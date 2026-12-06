const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const crypto=require('node:crypto');
const source=fs.readFileSync('infrastructure/auth-api/index.mjs','utf8');
const deploySource=fs.readFileSync('aws-deploy-auth-api.ps1','utf8');
const recoveryDeploySource=fs.readFileSync('aws-deploy-auth-recovery.ps1','utf8');
const currentLegalVersion=source.match(/const legalVersion = "([^"]+)"/)[1];
assert.match(source,/const loginHandoffSeconds = 15 \* 60;/,'phone sign-in handoffs must allow enough time to choose or change a Cognito account');
assert.match(source,/expiresAt: \{ N: String\(now\(\) \+ loginHandoffSeconds\) \}/,'the pending OAuth proof must use the shared handoff window');
assert.match(source,/oauthCookieName,[\s\S]{0,100}browserSecret,[\s\S]{0,100}loginHandoffSeconds/,'the browser-bound OAuth cookie must live for the full handoff window');
assert.match(source,/redirect\(siteUrl \+ "\/\?signin=expired", \[expiredBrowserCookie\]\)/,'an expired phone login must return to a retryable DanzStak screen instead of raw API output');
assert.match(source,/if \(mode === "login" \|\| mode === "reauth"\) url\.searchParams\.set\("prompt", "login"\);/,'explicit login must force fresh email and password fields instead of Cognito remembered-account reuse');
assert.match(source,/mode === "reset"[\s\S]{0,80}"\/forgotPassword"/,'password recovery must use Cognito managed login instead of trapping members on DanzStak');
assert.match(source,/path === "\/auth\/reset-password"[\s\S]{0,100}startLogin\("reset", "", "", requestLanguage\(event\)\)/,'the public password-recovery route must open Cognito forgot-password');
assert.match(deploySource,/"GET \/auth\/reset-password"/,'the Auth API deployment must publish the password-recovery route through API Gateway');
assert.match(recoveryDeploySource,/\[switch\]\$ConfirmProduction/,'the scoped auth release must require an explicit production switch');
assert.match(recoveryDeploySource,/GET \/auth\/login[\s\S]+get-integration[\s\S]+IntegrationUri/,'the scoped auth release must derive and verify the live login integration');
assert.match(recoveryDeploySource,/update-function-code/,'the scoped auth release must publish the reviewed Lambda bundle');
assert.match(recoveryDeploySource,/GET \/auth\/reset-password/,'the scoped auth release must publish the password-recovery route');
assert.match(recoveryDeploySource,/RollbackBundle[\s\S]+update-function-code/,'the scoped auth release must preserve a rollback path');
assert.match(recoveryDeploySource,/Add-Type -AssemblyName System\.Net\.Http[\s\S]+HttpClientHandler/,'the scoped auth release must load its HTTP client assembly before live redirect verification');
assert.match(recoveryDeploySource,/foreach \(\$attempt in 1\.\.12\)[\s\S]+Start-Sleep -Seconds 5/,'the scoped auth release must wait for API Gateway route propagation before rolling back');
assert.match(recoveryDeploySource,/resetSourceArn = [^\n]+GET\/auth\/reset-password/,'the scoped auth release must scope its invoke permission to the password-recovery route');
assert.match(recoveryDeploySource,/lambda add-permission[^\n]+--source-arn \$resetSourceArn/,'the scoped auth release must grant API Gateway invoke access with the route-scoped ARN');
assert.match(recoveryDeploySource,/createdResetPermission[\s\S]+lambda remove-permission/,'the scoped auth release must roll back a newly created invoke permission on failure');
assert.doesNotMatch(recoveryDeploySource,/update-function-configuration|put-role-policy|\bsesv2\b|\bsns\b|\bdynamodb\b|secretsmanager/i,'the scoped auth release must not reconfigure IAM, SES, SNS, DynamoDB, Stripe secrets, or Lambda environment settings');
assert.match(source,/redirect\(siteUrl \+ "\/\?signin=failed", \[expiredBrowserCookie\]\)/,'credential and token failures must return to the DanzStak login screen');
assert.match(source,/path === "\/auth\/callback"[\s\S]{0,180}signin=unavailable/,'unexpected callback failures must return to DanzStak instead of a white API error page');
assert.equal(fs.readFileSync('assets/home.js','utf8').match(/const legalVersion = "([^"]+)"/)[1],currentLegalVersion,'signup and API must accept the same policy version');
const between=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const pair=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...pair.publicKey.export({format:'jwk'}),kid:'test-key',use:'sig',alg:'RS256'};
const context=vm.createContext({Buffer,createPublicKey:crypto.createPublicKey,verify:crypto.verify,AbortSignal,
  issuer:'https://issuer.test',clientId:'test-app',now:()=>1000,
  fetch:async()=>({ok:true,json:async()=>({keys:[jwk]})})});
vm.runInContext(between('async function verifyIdToken(', '// START SECURE COGNITO'),context);
const claims={iss:'https://issuer.test',aud:'test-app',token_use:'id',nonce:'test-nonce',sub:'owner-1',iat:900,exp:2000};
function token(changes={},header={alg:'RS256',kid:'test-key'}){
 const head=Buffer.from(JSON.stringify(header)).toString('base64url'),body=Buffer.from(JSON.stringify({...claims,...changes})).toString('base64url');
 return head+'.'+body+'.'+crypto.sign('RSA-SHA256',Buffer.from(head+'.'+body),pair.privateKey).toString('base64url');
}
const verify=async value=>{context.value=value;return vm.runInContext('verifyIdToken(value,"test-nonce","owner-1")',context);};
(async()=>{
 assert.equal((await verify(token())).sub,'owner-1');
 for(const changed of [{iss:'https://evil.test'},{aud:'other-app'},{token_use:'access'},{nonce:'wrong'},{sub:'another-user'},{exp:1000},{iat:1061},{exp:'2000'}]) await assert.rejects(verify(token(changed)));
 await assert.rejects(verify(token({}, {alg:'none',kid:'test-key'})));
 const forged=token().split('.');forged[1]=Buffer.from(JSON.stringify({...claims,sub:'forged-user'})).toString('base64url');await assert.rejects(verify(forged.join('.')));
 let item,reads=0;const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
 const sessions=vm.createContext({sessionCookieName:'__Host-danzstak_session',tableName:'sessions',now:()=>1000,sha256:digest,
  GetItemCommand:class{constructor(input){this.input=input;}},db:{send:async command=>{reads++;assert.equal(command.input.ConsistentRead,true);assert.equal(command.input.Key.sessionId.S,digest('a'.repeat(64)));return {Item:item};}}});
 vm.runInContext(between('function getCookie(', 'function secureCookie(')+between('async function getAuthenticatedSession(', 'const groupCategories'),sessions);
 const session=async cookie=>{sessions.event={cookies:cookie?[`__Host-danzstak_session=${cookie}`]:[]};return vm.runInContext('getAuthenticatedUser(event)',sessions);};
 assert.equal(await session(),null);assert.equal(await session('malformed'),null);assert.equal(reads,0);
 const valid={type:{S:'user_session'},userId:{S:'owner-1'},expiresAt:{N:'2000'}};
 for(const invalid of [undefined,{...valid,type:{S:'oauth_pending'}},{...valid,userId:undefined},{...valid,expiresAt:{N:'1000'}},{...valid,expiresAt:{N:'NaN'}}]){item=invalid;assert.equal(await session('a'.repeat(64)),null);}
 item=valid;assert.equal(await session('a'.repeat(64)),'owner-1');
 let acceptance,writes=0,started=0;
 const legal=vm.createContext({legalVersion:currentLegalVersion,legalCookieName:'legal',siteUrl:'https://danzstak.com',tableName:'sessions',allowedOrigins:new Set(['https://danzstak.com']),now:()=>1000,sha256:digest,
  signupCap:{status:async()=>({open:legal.placesOpen!==false})},randomValue:()=> 'b'.repeat(64),corsHeaders:()=>({}),secureCookie:()=> 'secure-test-cookie',clearCookie:()=> 'clear-test-cookie',
  errorResponse:(statusCode,error)=>({statusCode,error}),redirect:(url,cookies)=>({statusCode:302,url,cookies}),
  validPassCode:code=>/^[a-f0-9]{48}$/.test(String(code||'')),waitlistPassValid:async code=>code==='c'.repeat(48),
  startLogin:async(mode,id,next,lang,pass)=>{started++;return {statusCode:302,mode,id,pass};},GetItemCommand:class{},PutItemCommand:class{constructor(input){this.input=input;}},
  db:{send:async command=>{if(command.input){writes++;assert.equal(command.input.Item.type.S,'legal_pending');}return {Item:acceptance};}}
 });
 vm.runInContext(between('function getCookie(', 'function secureCookie(')+between('async function acceptLegalTerms(', '// COMPLETE SECURE LOGIN'),legal);
 const accept=async body=>{legal.event={headers:{origin:'https://danzstak.com'},body:JSON.stringify(body)};return vm.runInContext('acceptLegalTerms(event)',legal);};
 assert.equal((await accept({})).statusCode,400);assert.equal((await accept({version:'old',termsAccepted:true,privacyAcknowledged:true})).statusCode,400);assert.equal(writes,0);
 assert.equal((await accept({version:currentLegalVersion,termsAccepted:true,privacyAcknowledged:true})).statusCode,201);assert.equal(writes,1);
 legal.event={cookies:[]};assert.match((await vm.runInContext('startSignup(event)',legal)).url,/legal=required/);
 legal.event={cookies:['legal='+ 'b'.repeat(64)]};acceptance={type:{S:'legal_pending'},legalVersion:{S:currentLegalVersion},expiresAt:{N:'999'}};
 assert.match((await vm.runInContext('startSignup(event)',legal)).url,/legal=required/);assert.equal(started,0);
 acceptance.expiresAt.N='2000';assert.equal((await vm.runInContext('startSignup(event)',legal)).mode,'signup');assert.equal(started,1);
 // Doors open for 250 accounts: when every place is taken, Sign Up never reaches account creation.
 legal.placesOpen=false;assert.match((await vm.runInContext('startSignup(event)',legal)).url,/signup=full/);assert.equal(started,1);
 // A let-in pass from the waitlist gets through a full house and is carried into the sign-in; a made-up one doesn't.
 legal.event.queryStringParameters={pass:'d'.repeat(48)};assert.match((await vm.runInContext('startSignup(event)',legal)).url,/signup=full/);assert.equal(started,1);
 legal.event.queryStringParameters={pass:'c'.repeat(48)};const passed=await vm.runInContext('startSignup(event)',legal);assert.equal(passed.pass,'c'.repeat(48));assert.equal(started,2);
 legal.event.queryStringParameters=undefined;legal.placesOpen=true;
 let useCookie=true,failRevocation=false;const revoked=[];
 const signout=vm.createContext({allowedOrigins:new Set(['https://danzstak.com']),corsHeaders:()=>({}),getSessionId:()=>useCookie?'a'.repeat(64):null,
  getAuthenticatedSession:async()=>useCookie?{userId:'owner-1',deviceId:'11111111-1111-4111-8111-111111111111'}:null,accountForSub:async()=> 'owner@example.com',sha256:digest,tableName:'sessions',sessionDevicesTable:'devices',presenceTable:'presence',sessionCookieName:'session',clearCookie:()=> 'cleared',console:{error(){}},
  DeleteItemCommand:class{constructor(input){this.input=input;}},db:{send:async command=>{if(command.input.TableName==='sessions'){assert.equal(command.input.ExpressionAttributeValues[':userSession'].S,'user_session');if(failRevocation)throw Error('revocation unavailable');}revoked.push(command.input);return {};}}
 });
 vm.runInContext(between('async function logout(event)', '// API GATEWAY ROUTES'),signout);
 signout.event={headers:{origin:'https://untrusted.example','content-type':'application/json'}};assert.equal((await vm.runInContext('logout(event)',signout)).statusCode,403);assert.equal(revoked.length,0);
 signout.event={headers:{origin:'https://danzstak.com'}};assert.equal((await vm.runInContext('logout(event)',signout)).statusCode,415);assert.equal(revoked.length,0);
 signout.event={headers:{origin:'https://danzstak.com','content-type':'application/json'}};
 let signedOut=await vm.runInContext('logout(event)',signout);assert.equal(signedOut.statusCode,200);assert.equal(signedOut.cookies[0],'cleared');assert.equal(revoked.length,3);
 assert.equal(revoked[0].Key.sessionId.S,digest('a'.repeat(64)));assert.equal(revoked[1].TableName,'devices');assert.equal(revoked[2].TableName,'presence');
 failRevocation=true;await assert.rejects(vm.runInContext('logout(event)',signout));failRevocation=false;useCookie=false;revoked.length=0;
 signedOut=await vm.runInContext('logout(event)',signout);assert.equal(signedOut.statusCode,200);assert.equal(revoked.length,0,'signing out twice remains safe and idempotent');
 console.log('Authentication checks passed: real RSA signatures, token claims, opaque sessions, expiration, signup consent gates, and session revocation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
