"use strict";
// One SMTP conversation that stops before any message: banner, EHLO (HELO if refused), optional STARTTLS, MAIL FROM,
// RCPT TO, QUIT. There is no DATA or BDAT here at all, and command() refuses them, so a message can never be sent.
const net = require("node:net");
const tls = require("node:tls");

class SmtpError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; } // kind: "unreachable" | "timeout" | "closed"
}

// Reply lines -> { code, enhanced, text }. "550-5.1.1 The email..." + "550 5.1.1 ...more" -> code 550, enhanced 5.1.1.
function parseReply(lines) {
  const code = Number(String(lines.at(-1)).slice(0, 3)) || 0;
  const text = lines.map(l => String(l).slice(4)).join(" ").replace(/\s+/g, " ").trim();
  const m = text.match(/^([245])\.(\d{1,3})\.(\d{1,3})\b/);
  return { code, enhanced: m ? `${m[1]}.${m[2]}.${m[3]}` : "", text };
}

class SmtpSession {
  constructor({ host, port = 25, servername, localAddress, timeouts = {} }) {
    this.host = host; this.port = port; this.servername = servername || host; this.localAddress = localAddress;
    this.t = { connect: 15000, banner: 60000, command: 30000, ...timeouts };
    this.lines = []; this.replies = []; this.waiter = null; this.buffer = ""; this.ended = false; this.extensions = "";
    this.sent = []; // every command line written, for the tests and the no-DATA promise
  }

  _attach(socket) {
    this.socket = socket;
    socket.setEncoding("latin1");
    socket.on("data", chunk => this._data(chunk));
    socket.on("error", err => this._fail(new SmtpError("closed", err.code || err.message)));
    socket.on("close", () => { this.ended = true; this._fail(new SmtpError("closed", "connection closed")); });
  }

  _data(chunk) {
    this.buffer += chunk;
    let nl;
    while ((nl = this.buffer.indexOf("\n")) >= 0) {
      const line = this.buffer.slice(0, nl).replace(/\r$/, "");
      this.buffer = this.buffer.slice(nl + 1);
      this.lines.push(line);
      if (/^\d{3}(?: |$)/.test(line)) { this.replies.push(parseReply(this.lines)); this.lines = []; }
    }
    this._deliver();
  }

  _deliver() {
    if (this.waiter && this.replies.length) { const w = this.waiter; this.waiter = null; clearTimeout(w.timer); w.resolve(this.replies.shift()); }
  }

  _fail(err) { if (this.waiter) { const w = this.waiter; this.waiter = null; clearTimeout(w.timer); w.reject(err); } }

  _read(ms) {
    if (this.replies.length) return Promise.resolve(this.replies.shift());
    if (this.ended) return Promise.reject(new SmtpError("closed", "connection closed"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiter = null; reject(new SmtpError("timeout", "no reply")); }, ms);
      this.waiter = { resolve, reject, timer };
    });
  }

  // Opens the connection and returns the banner reply.
  open() {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: this.host, port: this.port, family: 4, localAddress: this.localAddress });
      const timer = setTimeout(() => { socket.destroy(); reject(new SmtpError("unreachable", "connect timeout")); }, this.t.connect);
      socket.once("connect", () => { clearTimeout(timer); socket.removeAllListeners("error"); this._attach(socket); this._read(this.t.banner).then(resolve, reject); });
      socket.once("error", err => { clearTimeout(timer); reject(new SmtpError("unreachable", err.code || err.message)); });
    });
  }

  command(line, ms = this.t.command) {
    if (/^\s*(DATA|BDAT)\b/i.test(line)) throw new Error("The verifier never sends a message.");
    if (this.ended) return Promise.reject(new SmtpError("closed", "connection closed"));
    this.sent.push(line);
    this.socket.write(`${line}\r\n`);
    return this._read(ms);
  }

  async hello(name) {
    let reply = await this.command(`EHLO ${name}`);
    if (reply.code >= 500) reply = await this.command(`HELO ${name}`);
    this.extensions = reply.code === 250 ? reply.text : "";
    return reply;
  }

  get offersStartTls() { return /\bSTARTTLS\b/i.test(this.extensions); }

  // Upgrades to TLS. The certificate is not checked: nothing secret is sent, and many receiving servers use
  // self-signed certificates on port 25.
  async startTls() {
    const reply = await this.command("STARTTLS");
    if (reply.code !== 220) return false;
    const plain = this.socket;
    plain.removeAllListeners("data"); plain.removeAllListeners("error"); plain.removeAllListeners("close");
    await new Promise((resolve, reject) => {
      const secure = tls.connect({ socket: plain, servername: net.isIP(this.servername) ? undefined : this.servername, rejectUnauthorized: false });
      const timer = setTimeout(() => { secure.destroy(); reject(new SmtpError("timeout", "TLS timeout")); }, this.t.command);
      secure.once("secureConnect", () => { clearTimeout(timer); secure.removeAllListeners("error"); this._attach(secure); resolve(); });
      secure.once("error", err => { clearTimeout(timer); reject(new SmtpError("closed", err.code || err.message)); });
    });
    return true;
  }

  async quit() {
    try { if (!this.ended) await this.command("QUIT", 5000); } catch { /* the server may just hang up */ }
    try { this.socket?.end(); } catch { /* already gone */ }
    setTimeout(() => { try { this.socket?.destroy(); } catch { /* gone */ } }, 2000).unref();
  }
}

module.exports = { SmtpSession, SmtpError, parseReply };
