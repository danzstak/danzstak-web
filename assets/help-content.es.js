// DanzStak Help: Spanish translation of help-content.en.js (same section and article ids, same blocks).
(function () {
  "use strict";
  const sections = [
    { id: "products", title: "Cómo funciona DanzStak", articles: [
      { id: "epk", q: "¿Qué es el creador de EPK?", a: [
        { price: "Gratis" },
        "Crea tu dossier de prensa electrónico paso a paso: biografía, fotos, vídeo, lanzamientos, conciertos, plano de escenario y rider. Publícalo y comparte su enlace y su código QR. Crearlo, editarlo y enviarlo tú mismo es gratis, siempre." ] },
      { id: "aiEpk", q: "¿Qué es el EPK con IA?", a: [
        { price: "$6.30" },
        "La IA de DanzStak encuentra tus propias páginas (Discogs, YouTube, streaming y más), te pregunta \"¿Eres tú?\" para que marques solo las tuyas, y escribe un borrador de EPK con toda tu carrera. Revisas cada palabra antes de que se publique nada. Incluye todos los rediseños con IA que quieras, 3 cada 24 horas." ] },
      { id: "aiRedesign", q: "¿Qué es el rediseño con IA?", a: [
        { price: "Gratis" },
        "La IA reescribe y rediseña un EPK que hizo para ti. No cambia nada hasta que lo hayas revisado. Viene con tu EPK con IA: todos los que quieras, 3 cada 24 horas. Cada uno se abre de nuevo 24 horas después de usarlo, y la pantalla dice cuándo se abre el siguiente. No se vende por separado." ] },
      { id: "aiProfile", q: "¿Qué es el perfil con IA?", a: [
        { price: "$6.30" },
        "La IA prepara tu perfil de DanzStak (portada, foto, nombre, información, franja de la tienda) con las páginas que confirmas. Primero lo revisas tú. Pagas una vez y después haces todos los borradores que quieras, 3 cada 24 horas." ] },
      { id: "aiShop", q: "¿Qué es la tienda con IA?", a: [
        { price: "$6.30" },
        "La IA prepara tu tienda y escribe hasta 10 anuncios con tus fotos y páginas. Revisas cada anuncio antes de que se publique." ] },
      { id: "shopManager", q: "¿Qué es Shop Manager AI?", a: [
        { price: "$21.20" },
        "Lo mismo que la tienda con IA, para hasta 250 anuncios de una vez.",
        { soon: "Shop Manager AI todavía no está a la venta." } ] },
      { id: "email", q: "¿Cuánto cuesta un correo de contratación?", a: [
        { price: "$3.65" },
        "Desde el Escenario eliges salas, tiendas de discos, radios o prensa, y cada uno recibe un correo personal con un enlace privado a tu EPK. Las respuestas te llegan en SYNC.",
        "Un correo es un crédito. El crédito solo se gasta cuando la sala abre tu EPK; si no lo abre en 30 días, vuelve a ti." ] },
      { id: "packs", q: "¿Qué son los paquetes Starter, Club y Tour?", a: [
        { price: "$22.20+" },
        { list: ["Starter Pack: un EPK con IA y 11 correos de contratación, $22.20.", "Club Pack: un EPK con IA y 21 correos de contratación, $34.98.", "Tour Pack: un EPK con IA, 31 correos de contratación y el Tour Itinerary, $45.05."] },
        "Los correos se quedan en tu cuenta hasta que los envíes.",
        { soon: "Los paquetes todavía no están a la venta. Los correos de contratación sueltos, sí." } ] },
      { id: "trackLists", q: "¿Cómo funcionan las listas de temas para los derechos?", a: [
        { price: "Gratis" },
        "Menú → Listas de temas. Anota la fecha y lo que tocaste: título, artista y los autores si los conoces. Solo una lista, nunca audio.",
        "Puedes pegar una lista, elegir un archivo de texto o CSV, o copiar una lista anterior.",
        "Para una fecha en los Países Bajos, DanzStak sugiere BumaStemra. Entras en tu propia cuenta de MijnBumaStemra y envías allí la lista. DanzStak no la envía por ti.",
        "No tienes que ser miembro de BumaStemra. Necesitas una cuenta gratuita de MijnBumaStemra, que no te convierte en miembro. Los derechos van a los autores de las obras tocadas, y DanzStak no puede prometer un pago.",
        "Para una fecha en Estados Unidos, DanzStak sugiere BMI. BMI Live es solo para autores de BMI que tocaron en el concierto, y tú introduces los datos allí. Con ASCAP, SESAC u otra sociedad, comunícalo allí.",
        "Sube la lista de tu software de DJ: rekordbox, Serato, Traktor, Engine DJ, VirtualDJ, djay o Mixxx (TXT, CSV, M3U, M3U8, NML, XML, JSON, HTML o PLS), o un archivo Excel (XLSX). El archivo se lee en tu dispositivo y los archivos de audio se rechazan.",
        "Guarda una vez tus canciones en Mis temas. Los autores de BMI pueden usar el archivo del catálogo de su cuenta de BMI (Works Catalog, Reports, Export All to CSV). Después de una fecha, toca los temas que tocaste y DanzStak los pone en el orden que pide BMI Live. DanzStak nunca necesita tu acceso a BMI.",
        "El día después de una fecha de tu calendario, DanzStak te lo recuerda una vez, y otra el tercer día si no hay lista. Puedes desactivarlo al final de Listas de temas.",
        "Listas de temas → Mis temas → Revisar mis derechos compara la lista de tus obras en tu sociedad con Mis temas. Esa lista la descargas o la copias tú, se lee en tu dispositivo y no se guarda. Ves qué falta, los títulos casi iguales y las canciones que puedes añadir. Solo compara títulos y no cambia nada en tu sociedad."
      ] },
      { id: "royalties", q: "¿Cómo me registro para cobrar regalías?", a: [
        { price: "Gratis" },
        "Music HQ → Regalías (está en el Menú). Unas preguntas te muestran qué registros necesitas: ASCAP o BMI, SoundExchange, The MLC, Songtrust o la Harry Fox Agency, o la sociedad de tu país.",
        "Escribe una vez tus datos y tus canciones, con cada autor y su parte. La página de cada organización te da el enlace al formulario, tus respuestas para copiar y lo que solo puedes hacer tú.",
        "Con la extensión de Sigmund, él pone nombres, títulos y códigos en los formularios de SoundExchange y The MLC contigo. Las reglas de los otros sitios no lo permiten, o no pudo leerlas, así que ahí copias tú.",
        "Documento, impuestos, banco, firma y Enviar siempre te tocan a ti. DanzStak nunca pide un número de la Seguridad Social, de cuenta ni una contraseña. Las regalías nunca se prometen: el registro te permite cobrar lo que te corresponde.",
        "Una vez al día Sigmund busca tus lanzamientos nuevos en Deezer y Apple Music, desde tu EPK publicado. Cuando encuentra uno, un aviso abre su chat y te enseña a rellenar los formularios. Puedes apagarlo en la página Regalías." ] },
      { id: "postGig", q: "¿Cómo publico un concierto?", a: [
        { price: "Gratis" },
        "Escribe \"publicar un concierto\" a Sigmund, o ve a El Escenario → Convocatorias → Publicar un concierto. Puede hacerlo cualquiera con una cuenta gratis: un bar, un festival, un promotor, una boda.",
        "Di qué necesitas con tus palabras y Sigmund rellena el formulario, o rellénalo tú. Dices cuánto cobra el artista y si tiene que pagar algo. Sigmund lo revisa y entra en las convocatorias, también en la lista pública danzstak.com/gigs.html.",
        "Las bandas se proponen en DanzStak. La campana te avisa y lees las propuestas en Publicar un concierto. Tu nombre, correo y teléfono nunca se muestran. Ciérralo cuando quieras; se cierra solo tras el último día.",
        "Un concierto publicado por un miembro lleva un aviso, porque DanzStak no ha comprobado quién está detrás. Nunca envíes dinero ni datos bancarios para tocar. Si algo va mal, pulsa Denunciar." ] },
      { id: "facebookPage", q: "¿Puede Sigmund arreglar mi página de Facebook?", a: [
        { price: "Gratis" },
        "Music HQ → Tu página de Facebook (está en el Menú). Elige qué debe conseguir la página y enséñasela a Sigmund: pega lo que dice, añade capturas cuando se ofrezca, o usa tu EPK. La mira como un publicista: qué se ve primero, qué mantener y qué cambiar.",
        "Escribe la línea bajo tu nombre, tu Información, una publicación para fijar y tres más. Léelas y cambia lo que quieras.",
        "Con su extensión, abre tu página en Chrome en un ordenador, toca el cuadro que quieres cambiar y luego Sigmund. Él pone las palabras y puede deshacerlo. Guardar o Publicar lo tocas tú. Sin la extensión, copia cada parte.",
        "Si ves Conectar Facebook, puedes pulsar Permitir una vez en Facebook. Sigmund mira tu página, te enseña cada cambio y los hace cuando digas que sí. Sin eso, no lee tu página ni publica por ti. Cada vez usa una de tus preguntas del día." ] },
      { id: "social", q: "¿Puede Sigmund escribir a gente en redes sociales?", a: [
        { price: "Gratis" },
        "Music HQ → Mensajes en redes (está en el Menú). Di para quién es y de qué trata. Sigmund escribe un mensaje corto con tus palabras y tu EPK, y puedes cambiarlo todo.",
        "Lo envías tú, a una persona cada vez. Con la extensión de Sigmund, abre el chat de alguien en Facebook, TikTok o Bluesky, escribe su nombre y él pone el mensaje en el cuadro. En otras redes lo copia. Para Telegram, un enlace abre el chat con las palabras listas.",
        "Sigmund nunca toca Enviar, no lee tus chats y no escribe a todos los de una página. Para en 20 al día, porque las redes bloquean cuentas que parecen spam. Para llegar a todos tus fans a la vez, envía una newsletter.",
        "Cada mensaje que escribe usa una de tus preguntas del día. DanzStak no guarda el mensaje ni los nombres." ] },
      { id: "beforeSign", q: "¿Cómo reviso un contrato antes de firmar?", a: [
        { price: "Gratis" },
        "Pregunta a Sigmund por cada parte que no tengas clara: pega el texto, hasta 1.000 caracteres cada vez. Te lo explica con palabras sencillas y sugiere qué pedir. Cada vez usa una de tus preguntas del día.",
        "Mira cinco cosas: costes, pagar por tocar, quién se queda con los derechos, cuánto dura y cómo salir.",
        "Son sugerencias, no asesoramiento legal, y nunca te dice que firmes ni que no firmes. Se le puede escapar algo. Antes de firmar, que lo lea todo un abogado musical.",
        "Darle el contrato entero como archivo es parte del Sigmund de pago. Aún no está a la venta." ] },
      { id: "numbers", q: "¿Cómo funciona Mis números?", a: [
        { price: "Gratis" },
        "Music HQ → Mis números muestra los discos que vendiste en 7, 30 o 90 días, por lanzamiento, por formato y por día.",
        "Los dos recuentos van uno al lado del otro y nunca se suman. Bazaar cuenta los pedidos pagados; los pedidos de prueba no cuentan y un reembolso completo quita la venta. En conciertos es lo que escribes tú después de tocar, marcado como declarado por el artista.",
        "Añade tus lanzamientos y vincula cada anuncio del Bazaar a uno. DanzStak puede sugerir un vínculo y tú dices que sí. Un anuncio sin vincular no se cuenta.",
        "Un recuento que nadie ha dado aparece como --, no 0. Solo tú ves tus números, salvo que pongas un lanzamiento en la DanzStak Chart - Weekly.",
        "DanzStak Chart - Weekly está en The Signal. Está apagado para cada lanzamiento hasta que abras el lanzamiento en Mis números y lo actives. Ordena los discos vendidos en el Bazaar de viernes a jueves, 4 como máximo por comprador. Las ventas que declaras en conciertos están al lado y no cambian el puesto. Si una semana hay muy pocos lanzamientos que cumplan, no hay lista. Puedes quitar un lanzamiento cuando quieras, y sale también de las semanas pasadas.",
        "Para las reproducciones, añade tu propio informe: descárgalo de Spotify for Artists, DistroKid, TuneCore, CD Baby u otra distribuidora con el botón del sitio y elige el archivo. Se lee en tu dispositivo. Las columnas de dinero nunca se envían, guardan ni muestran. Lo compruebas antes de añadirlo, los meses siguen siendo meses y el mismo informe dos veces no cuenta dos veces. Cada fuente va por su cuenta.",
        "Añade el enlace de tus vídeos de YouTube para ver las visualizaciones que YouTube muestra ahora. DanzStak no guarda esos números, no los suma ni los compara. Cuando un disco se vende en el Bazaar mucho más que en una semana normal recibes un aviso, uno al día como máximo; el interruptor está en Mis números. Con la sesión iniciada puedes preguntarle a Sigmund por tus números. Nadie más puede." ] },
      { id: "signal", q: "¿Qué es The Signal?", a: [
        { price: "Gratis" },
        "The Signal es la revista musical de DanzStak: noticias sobre discos, giras y vídeos, contadas por quienes los hacen.",
        "Ábrela desde Menú → The Signal, o en danzstak.com/signal. Cualquier miembro puede publicar gratis un artículo, con su propia página para compartir." ] },
      { id: "newsletter", q: "¿Cómo funcionan las newsletters?", a: [
        { price: "Gratis" },
        "Cualquiera en DanzStak puede tener una lista y mandar newsletters, con o sin EPK: el saludo de Año Nuevo, un concierto, cualquier noticia. Los fans se apuntan a tu lista de correo con el botón del sobre de tu perfil, o dicen que sí justo después de seguirte. En Music HQ → Boletines les escribes: empieza con una plantilla (nuevo lanzamiento, concierto, fechas de gira, merch, gracias) o una página en blanco, añade una línea de vista previa, hasta 4 fotos, hasta 4 enlaces a temas, un vídeo y un botón, envíate una prueba y luego envía. Sale como un correo diseñado de \"<tu proyecto> via DanzStak\", con un número de edición y el enlace de cada fan para darse de baja. Escribir y enviar es gratis, una newsletter al día.",
        "Empieza con una plantilla: Nuevo lanzamiento, Próximo concierto, Fechas de gira, Merch nuevo, Nuevo vídeo o Gracias. Rellena unos campos (título, fecha, enlace, portada o flyer) y DanzStak escribe el asunto, la línea de vista previa, el mensaje, las imágenes y el botón; puedes cambiarlo todo antes de enviar. Guardar como mi plantilla conserva las tuyas (hasta 12) para la próxima vez. Elige el diseño del correo: Backstage, Cartel, Fanzine, Estudio, Neón o Festival.",
        "Deja que Sigmund la escriba por $6.30 la newsletter (gratis si tienes un EPK de IA), con todas las versiones nuevas que quieras, 3 cada 24 horas. Un sello, un mánager o una agencia que añadas por su @usuario puede enviar por ti, y ves quién envió cada una.",
        "Solo ves números (enviados, rebotados, marcados como spam), nunca la dirección de un fan." ] },
      { id: "tour", q: "¿Qué hacen el Tour Manager y el Tour Itinerary?", a: [
        { price: "Gratis" },
        "Cuando tus propuestas han salido, el Tour Manager muestra las fechas ofrecidas, reservadas y confirmadas en un calendario, pone los conciertos en fila en el mapa y suma los costes. Es gratis.",
        "El Tour Itinerary ($6.30) es el libro de gira para imprimir, con la ruta y una hoja del día para cada concierto, para toda la banda. Es gratis para giras con 20 o más conciertos confirmados.",
        { soon: "El Tour Itinerary todavía no está a la venta." } ] },
      { id: "unlock", q: "¿Qué es desbloquear el contacto de una sala?", a: [
        { price: "$1.80" },
        "Muestra el contacto de contratación de una sala, para que puedas escribirle directamente." ] },
      { id: "sync", q: "¿Qué es SYNC?", a: [
        { price: "Gratis" },
        "Mensajes, llamadas de voz y videollamadas entre miembros, como el mensajero de tu teléfono. Los mensajes funcionan en cualquier dispositivo. Las llamadas y los mensajes de voz piden verificar este dispositivo una vez, con un código por SMS a tu teléfono o un número DS." ] },
      { id: "ds", q: "¿Qué es un número DS?", a: [
        { price: "$4.18" },
        "Para quien no quiere dar su número: un número solo de DanzStak que verifica este dispositivo para las llamadas de SYNC. No es un número de teléfono real: sin SMS, sin llamadas al exterior, sin llamadas de emergencia." ] },
      { id: "translate", q: "¿Cuánto cuesta la traducción de SYNC?", a: [
        { price: "$6.30+" },
        "Subtítulos en directo en tu idioma durante una llamada de SYNC. Cada cuenta tiene 10 minutos de prueba gratis, una sola vez. Después: 30 minutos por $6.30, 90 minutos por $11.60 o 240 minutos por $22.20. Los minutos sirven para todas tus llamadas y no caducan.",
        "Los subtítulos son traducción automática y pueden equivocarse: confirma por escrito precios, fechas y acuerdos. DanzStak no revisa lo que dice una traducción.",
        { soon: "Los minutos de traducción todavía no están a la venta, así que después de los 10 minutos gratis la traducción en directo se detiene." } ] },
      { id: "bazaar", q: "¿Cómo funcionan el Bazaar y las tiendas?", a: [
        { price: "6 %" },
        "Cualquier miembro puede abrir una tienda en su perfil, y sus artículos también salen en el Bazaar. Quien compra paga el precio más la comisión de DanzStak (6 %, más $1 en pedidos de menos de $30). Quien vende recibe su precio completo más el envío cuando el artículo llega.",
        "Los pagos son reales: quien compra paga con tarjeta a través de Stripe." ] },
      { id: "tickets", q: "¿Cómo funcionan las entradas de eventos?", a: [
        { price: "6 %" },
        "Un promotor publica un evento con un flyer o un vídeo de 15 segundos y vende entradas en DanzStak, o pone el enlace a una web de entradas externa. Cada entrada lleva el nombre de quien la compra, salvo que el promotor lo desactive. El dinero de las entradas se guarda hasta después del concierto. El promotor recibe el precio completo de la entrada; quien compra paga el precio más la comisión de DanzStak (6 %, más $1 en pedidos de menos de $30).",
        "Los pagos son reales: quien compra paga con tarjeta a través de Stripe." ] },
      { id: "pivot", q: "¿Qué es Pivot?", a: [
        { price: "Gratis" },
        "Trae tus publicaciones, fotos y vídeos de Facebook y otras plataformas con tus propios datos descargados, invita a tu gente, y exporta o borra todo cuando quieras." ] }
    ] },
    { id: "start", title: "Primeros pasos", articles: [
      { id: "what", q: "¿Qué es DanzStak?", a: [
        "DanzStak es un club digital para la música: los artistas crean un dosier de prensa (un EPK), lo envían a las salas y consiguen conciertos. Alrededor de eso hay un feed (Mix), mensajes y llamadas (SYNC), Tribes, eventos y tiendas de miembros.",
        "Tus publicaciones se muestran por orden de tiempo. No se clasifica nada, no hay anuncios en Mix y puedes descargar tus datos cuando quieras." ] },
      { id: "join", q: "¿Cómo me uno?", a: [
        { steps: ["Abre danzstak.com y marca la casilla para aceptar las Condiciones del servicio y la Política de privacidad.", "Toca Registrarse y crea tu cuenta con un correo y una contraseña.", "Elige tu nombre y tu @usuario. Todo el mundo los elige antes de usar DanzStak; los dos deben ser únicos.", "Después DanzStak te ofrece configurar SYNC en este dispositivo. Puedes hacerlo ahora o tocar \"Más tarde — solo mensajes\"."] },
        "Cualquiera puede unirse. DanzStak sigue en pruebas, así que algunas cosas pueden cambiar." ] },
      { id: "founding", q: "¿Qué es el regalo para miembros fundadores?", a: [
        "Los miembros fundadores reciben gratis un EPK con IA y un perfil con IA. Regístrate gratis.",
        "Llega solo cuando te unes, y también lo reciben los miembros que ya estaban dentro. La campana te avisa, y Mix muestra una tarjeta hasta que crees tu EPK con IA o cierres la tarjeta.",
        "El EPK con IA incluye lo mismo que uno comprado: sus rediseños con IA y un email de contratación." ] },
      { id: "install", q: "¿Cómo pongo DanzStak en mi teléfono?", a: [
        { list: ["Android: abre danzstak.com en Chrome y toca Instalar para Android (o el menú ⋮ de Chrome y luego Instalar aplicación).", "iPhone y iPad: abre danzstak.com en Safari, toca Compartir y luego Añadir a pantalla de inicio."] },
        "DuckDuckGo y los navegadores que van dentro de Facebook, Instagram o TikTok no pueden instalar la app. DanzStak muestra Abrir en Chrome (Android) o Copiar enlace (iPhone; después pégalo en Safari).",
        "La app se actualiza sola; no hay nada que descargar de una tienda de aplicaciones." ] },
      { id: "language", q: "¿Cómo cambio el idioma?", a: [
        "Menú → Ajustes → Idioma. DanzStak empieza en el idioma de tu teléfono cuando lo tiene." ] },
      { id: "alerts", q: "¿Cómo recibo notificaciones?", a: [
        "DanzStak te lo pregunta una vez (\"No te pierdas ninguna llamada de DanzStak\"). Toca Activar alertas y permite las notificaciones cuando tu teléfono te lo pida.",
        "Si las bloqueaste, permite las notificaciones de danzstak.com en los ajustes de sitios de tu navegador. Sin ellas, las llamadas no pueden sonar con la app cerrada." ] }
    ] },
    { id: "mix", title: "Mix, Dailies y The Roll", articles: [
      { id: "post", q: "¿Cómo publico?", a: [
        { steps: ["Abre Mix y toca el cuadro que dice \"¿Qué estás pensando?\".", "Escribe hasta 5.000 caracteres. Toca Foto para añadir hasta 20 fotos, o Video para un video (MP4, WebM o MOV, de menos de 100 MB).", "Elige quién lo ve: Público, Amigos o Solo yo. Puedes añadir una ubicación.", "Toca Publicar."] },
        "Publica solo lo que hayas hecho tú. Un video puede llevar tu propia música; los archivos de audio sueltos no se pueden subir." ] },
      { id: "dailies", q: "¿Qué son los Dailies?", a: [
        "Cada foto o video que publicas va también a tus Dailies durante 24 horas. No hay una subida aparte.",
        "Tu casilla es la primera de la tira de arriba en Mix. Tócala para ver tus Dailies a pantalla completa y desliza a la izquierda o a la derecha. La claqueta muestra TAKE y un número: todos los Dailies que has publicado desde siempre. Nunca baja." ] },
      { id: "roll", q: "¿Qué es The Roll?", a: [
        "The Roll es la tira de videos de Mix. Cada video que publicas entra automáticamente y se queda hasta que lo eliminas.",
        "Toca un video para abrirlo a pantalla completa y luego desliza hacia arriba o hacia abajo. Los videos empiezan sin sonido; cuando activas el sonido, los siguientes videos lo mantienen." ] },
      { id: "cards", q: "¿Qué son las tarjetas entre publicaciones?", a: [
        "Después de cada cuatro publicaciones, una tarjeta por turno: un artículo en venta en el Bazaar, un EPK nuevo o un artista recién verificado, con la página con la que se verificó.",
        "Cambian cada vez que vuelves. Solo artículos y páginas de los miembros: nunca pagado, nunca publicidad." ] },
      { id: "viewer", q: "¿Cómo veo una foto o un video a pantalla completa?", a: [
        "Tócalo. Desliza hacia arriba o hacia abajo para pasar por las otras fotos de ese miembro (desde una foto) o por sus videos (desde un video). Pellizca para ampliar una foto. Toca ✕, desliza hacia abajo o pulsa Atrás para cerrar." ] },
      { id: "react", q: "¿Cómo funcionan las reacciones, los comentarios y guardar?", a: [
        "Debajo de cada publicación puedes reaccionar (Me gusta, No me gusta, Me encanta, Me río, Guau, Triste, Fuego), comentar (hasta 2.000 caracteres) y responder a un comentario. Los comentarios se muestran de más nuevo a más antiguo o al revés, nunca clasificados.",
        "Guardar deja una publicación para ti. Los videos guardados van a la carpeta Videos guardados de la pestaña Videos de tu perfil, y las fotos guardadas a Fotos guardadas en la pestaña Fotos. Solo tú ves estas carpetas. Menú → Guardado abre Videos guardados. Toca otra vez Guardado en una publicación para quitarla." ] },
      { id: "share", q: "¿Cómo comparto una publicación?", a: [
        "Toca Compartir en la publicación. Puedes compartirla en tu Mix o en una Tribe a la que te hayas unido, o copiar su enlace y enviarlo a SFScoop, WhatsApp, Facebook y otras apps.",
        "Solo las publicaciones Públicas se pueden compartir fuera de DanzStak. El autor original siempre aparece acreditado." ] },
      { id: "editpost", q: "¿Cómo edito, oculto o elimino mi publicación?", a: [
        "Toca ⋯ en tu publicación: Editar publicación, Eliminar publicación, Editar privacidad, ¿Quién puede comentar?, Fijar publicación, Mover al archivo.",
        "Si una publicación se compartió, al eliminarla se ofrece Quitar de aquí (solo este lugar) o Eliminar en todas partes (el original y cada vez que se compartió dentro de DanzStak). Las capturas de pantalla y las copias fuera de DanzStak no se pueden recuperar." ] },
      { id: "tag", q: "¿Cómo etiqueto a mis amigos?", a: [
        "En tu propia publicación de foto o video toca ⋯ → Etiquetar personas o ubicación. Puedes etiquetar hasta 10 amigos que permitan que los etiqueten. Cualquiera puede quitar su propia etiqueta." ] },
      { id: "order", q: "¿Por qué veo las publicaciones en este orden?", a: [
        "Mix va por orden de tiempo, lo más nuevo primero. Se cargan más publicaciones a medida que bajas, y al final dice \"Estás al día\". DanzStak no clasifica las publicaciones ni te sugiere publicaciones para que sigas bajando." ] }
    ] },
    { id: "profile", title: "Tu perfil y tus amigos", articles: [
      { id: "edit", q: "¿Cómo edito mi perfil?", a: [
        "Abre tu perfil y toca Editar. Puedes cambiar tu nombre, tu @usuario, tu bio (160 caracteres), tu historia, ubicación, trabajo y sitio web, y luego tocar Guardar.",
        "Toca tu portada o tu foto para cambiarla. Las fotos pueden ser JPG, PNG, WebP o GIF, de hasta 15 MB." ] },
      { id: "fit", q: "Mi foto sale cortada. ¿Cómo lo arreglo?", a: [
        "Usa Mover para ajustar: arrastra la foto con el dedo y pellizca o desliza para ampliar, luego Guardar. Funciona con la portada, la foto de perfil y la foto que va debajo de tu nombre." ] },
      { id: "albums", q: "¿Cómo funcionan los álbumes?", a: [
        "Las fotos y los videos que publicas van solos a Subidas desde el móvil o a Subidas desde el ordenador. En las pestañas Fotos y Videos puedes crear tus propios álbumes, cambiarles el nombre, mover fotos entre ellos y elegir quién ve cada álbum." ] },
      { id: "shareprofile", q: "¿Cómo comparto mi perfil?", a: [
        "Abre tu perfil → Compartir. Toca una app (Facebook, WhatsApp, X y más), o copia el enlace y envíalo a donde quieras. Tú decides si tu foto y tu nombre aparecen en la vista previa del enlace." ] },
      { id: "cleanup", q: "¿Cómo limpio mi perfil?", a: [
        "Toca Limpiar mi perfil en Editar perfil, o escribe a Sigmund \"limpia mi perfil\". Mira tus publicaciones y tu perfil y te muestra lo que merece la pena arreglar: las publicaciones repetidas, las que no tienen imagen (solo palabras, o un enlace que no muestra nada), un comentario que espera respuesta, lo que le falta a tu perfil, una publicación de música que solo ven tus amigos y un concierto del que aún no has hablado. Cada punto muestra la publicación de la que habla.",
        "Es gratis. Sigmund no elimina, no publica ni hace público nada por su cuenta: cada cambio lo tocas tú, y Quitar te pregunta antes, también cuando quitas varias a la vez. Al acabar la lista, te propone compartir tu perfil. Pedirle que reescriba tu bio y tu historia es el perfil con IA, y usa 1 de sus 3 borradores cada 24 horas." ] },
      { id: "aiprofile", q: "¿Qué es \"Escríbelo con IA\"?", a: [
        "Redacta un borrador de tu bio y de los datos de tu perfil a partir de unas pocas preguntas. Tú revisas cada palabra antes de guardar. Pagas una vez y después haces todos los borradores que quieras, 3 cada 24 horas.",
        "Cuesta $6.30 una sola vez ($5 + comisión). Los pagos son reales: se cobra a tu tarjeta." ] },
      { id: "friends", q: "¿Cómo añado amigos?", a: [
        { steps: ["Toca la búsqueda de la barra superior, o Amigos → Buscar personas, y escribe un nombre o un @usuario.", "Abre el perfil y toca Añadir amigo.", "La otra persona acepta o rechaza. Las solicitudes que recibes están arriba en tu pantalla de Amigos."] },
        "Para invitar a alguien que no está en DanzStak, usa el icono de persona de tu pantalla de Amigos." ] },
      { id: "follow", q: "¿Cómo sigo a alguien?", a: [
        "Abre su perfil y toca el icono de la radio. Lo sigues al momento. El icono se convierte en barras de sonido naranjas; tócalas para dejar de seguirlo.",
        "Un perfil muestra unos auriculares con cuántos lo siguen y una radio con a cuántos sigue. Tócalos para ver las listas.",
        "Seguir va en una sola dirección y la amistad en las dos. Seguir a alguien no te muestra sus publicaciones solo para amigos, y Mix sigue del más reciente al más antiguo." ] },
      { id: "block", q: "¿Cómo bloqueo o denuncio a alguien?", a: [
        "En su perfil o en tu chat con esa persona, elige Bloquear. No puede encontrarte ni contactarte, y no se le avisa. Puedes desbloquear en Ajustes → Miembros bloqueados.",
        "Para denunciar una publicación, toca ⋯ en ella → Denunciar publicación. Para cualquier otra cosa, usa Menú → Ayuda." ] }
    ] },
    { id: "tribes", title: "Tribes", articles: [
      { id: "whatis", q: "¿Qué es una Tribe?", a: [
        "Una Tribe es una comunidad en torno a una escena, una banda, una sala o una causa. Sus miembros se llaman The Crew; quienes la llevan son los Elders." ] },
      { id: "joinTribe", q: "¿Cómo me uno a una Tribe o salgo de ella?", a: [
        "Menú → Tribes → Descubrir, abre una Tribe y toca Unirse. Para salir, toca la etiqueta Unido → Salir de la Tribe. Puedes volver a unirte cuando quieras." ] },
      { id: "create", q: "¿Cómo creo una Tribe?", a: [
        { steps: ["Menú → Tribes → Crear Tribe.", "Ponle un nombre (de 3 a 75 caracteres) y elige una categoría.", "Añade una descripción corta si quieres y acepta las Normas de la comunidad.", "Toca Crear. Tú eres su primer Elder."] },
        { soon: "Las Tribes privadas y ocultas todavía no están abiertas: por ahora todas las Tribes son públicas." } ] },
      { id: "postTribe", q: "¿Cómo publico en una Tribe?", a: [
        "Únete y luego usa el cuadro \"Escribe algo en…\" de la página de la Tribe. Las fotos y los videos funcionan igual que en Mix." ] }
    ] },
    { id: "sync", title: "SYNC: mensajes y llamadas", articles: [
      { id: "chat", q: "¿A quién puedo escribir?", a: [
        "A tus amigos y a los miembros que comparten una Tribe contigo. Abre SYNC y toca Iniciar un chat nuevo.",
        "Puedes enviar texto (2.000 caracteres), fotos y videos, responder a un mensaje, reaccionar, reenviar, editar un mensaje durante 15 minutos y eliminarlo para ti o para todos." ] },
      { id: "verify", q: "¿Por qué tengo que verificar mi teléfono?", a: [
        "Escribir mensajes funciona desde el primer momento. Las llamadas de voz y las videollamadas necesitan que este dispositivo se verifique una vez, para que nadie pueda llamar o contestar en tu nombre desde otro dispositivo.",
        { steps: ["En SYNC toca Verificar.", "Escribe tu número de móvil y toca Enviar código.", "Escribe el código de 6 dígitos del mensaje de texto. En Android puede rellenarse solo."] },
        "El código vale 10 minutos. Puedes reenviarlo una vez pasados 60 segundos. Tu número sigue siendo privado: nadie en DanzStak puede verlo ni buscarlo." ] },
      { id: "calls", q: "¿Cómo hago una llamada?", a: [
        "Abre el chat y toca Llamada de voz o Videollamada. Durante la llamada tienes Altavoz, Video, Silenciar, Más, Compartir y Colgar. Puedes minimizar la llamada para seguir usando DanzStak." ] },
      { id: "ring", q: "¿Por qué no sonó mi teléfono?", a: [
        { list: ["Las notificaciones de DanzStak deben estar permitidas. SYNC muestra \"Activa las alertas de llamada\" cuando están desactivadas.", "Este dispositivo debe estar verificado.", "DuckDuckGo y los navegadores que van dentro de otras apps no pueden sonar con SYNC cerrado. Usa Chrome en Android o Safari en iPhone.", "Con SYNC cerrado, tu teléfono reproduce su sonido de notificación, no un tono de llamada."] } ] },
      { id: "translate", q: "¿Cómo funciona la traducción en directo en las llamadas?", a: [
        { steps: ["Durante una llamada toca Más → Traducción en directo.", "Elige tu idioma y toca Empezar.", "A la otra persona se le pide que lo permita. Después cada uno lee lo que dice el otro, en su propio idioma."] },
        "Funciona en 13 idiomas. No se guarda nada de lo que se dice. Cada cuenta tiene 10 minutos gratis, una sola vez; después se detiene hasta que los minutos estén a la venta.",
        "Los subtítulos son traducción automática y pueden equivocarse: confirma por escrito precios, fechas y acuerdos. DanzStak no revisa lo que dice una traducción." ] },
      { id: "note", q: "¿Qué es la nota escrita en una llamada?", a: [
        "Más → Nota escrita envía una nota corta (280 caracteres) que aparece en la pantalla de llamada de la otra persona. Desaparece cuando termina la llamada." ] },
      { id: "syncapp", q: "¿Puede SYNC ser una app aparte?", a: [
        { steps: ["En Android: mantén pulsado el icono de DanzStak en tu pantalla de inicio.", "SYNC aparece en la lista. Mantenlo pulsado y arrástralo a tu pantalla de inicio.", "El icono de SYNC abre directamente tus chats, con la misma cuenta."] },
        "O, en SYNC, elige \"SYNC como app propia\"." ] },
      { id: "several", q: "¿Puedo usar un teléfono para varias cuentas?", a: [
        "Sí. Un número de móvil puede verificar hasta 10 cuentas de DanzStak. Cuando inicias sesión con otra cuenta en un teléfono verificado, SYNC te pregunta si quieres usar este teléfono también para esa cuenta." ] },
      { id: "inviteCall", q: "¿Puedo llamar a alguien que no está en DanzStak?", a: [
        "Usa Invitar a un amigo para enviar un enlace de llamada. Sirve una sola vez, durante 24 horas. Tu amigo toca Contestar, se une a DanzStak, verifica su teléfono y queda conectado." ] },
      { id: "voice", q: "¿Puedo enviar mensajes de voz?", a: [
        { soon: "Los mensajes de voz todavía no están abiertos." } ] }
    ] },
    { id: "epk", title: "Tu EPK (dosier de prensa)", articles: [
      { id: "whatEpk", q: "¿Qué es un EPK?", a: [
        "Un dosier de prensa electrónico: una página que una sala o un promotor abre para ver quién eres, escucharte y verte, y saber cómo contratarte. Crear uno en DanzStak es gratis." ] },
      { id: "build", q: "¿Cómo creo mi EPK?", a: [
        { steps: ["Menú → Creador de EPK. La guía tiene cinco pasos: nombre, propuesta o bio, un enlace de música, una foto de prensa, un contacto de contratación.", "Añade lo demás que tengas: lanzamientos, conciertos, enlaces de video, archivos de prensa, plano de escenario y riders.", "Elige un estilo: Techno, Punk, Metal, House / EDM, o un estilo de fiestas y estaciones (De temporada, que cambia con el calendario, Navidad, Nochevieja, San Valentín y otros). Cambiar el estilo nunca cambia tus palabras.", "Toca Guardar borrador privado cuando quieras. Nadie ve un borrador."] },
        "DanzStak no aloja música: añade enlaces a Bandcamp, SoundCloud, Spotify, YouTube y otros.",
        "En Lanzamientos, Buscar portadas en mis enlaces trae la portada de cada disco desde tus enlaces de Spotify, Apple Music, Tidal, Deezer y otros. Confirma que son tuyas y van a sus lanzamientos.", "Un lanzamiento con el mismo nombre que uno de tus enlaces de Escuchar tiene un botón de play en su portada: abre el reproductor del sitio (Bandcamp, Spotify, Apple Music, SoundCloud, Deezer, Tidal). DanzStak nunca guarda tu música.",
        "Para Bandcamp, pega el código de su reproductor en Enlaces de música: en la página del disco elige Share / Embed, luego Embed, y copia todo el código. Sin él, tu disco de Bandcamp aparece como enlace. Añade tú la portada en Archivos de prensa.",
        "¿Ha hablado de ti la prensa? En el Creador de EPK, pon cada cita en su línea en Citas de prensa: la cita, la fuente y el enlace, separados por |. Cópiala palabra por palabra." ] },
      { id: "verifyAct", q: "¿Por qué todavía no puedo publicar?", a: [
        "Un proyecto debe estar verificado antes de que su EPK sea público, para que nadie pueda publicar con tu nombre. Elige una forma:",
        { list: ["Tu propio sitio web: añade la etiqueta corta que te da DanzStak.", "Un código en una página pública: pega el código en tu bio de SoundCloud, Instagram o YouTube.", "Revisión de un editor: envía un enlace a un anuncio de concierto, una página de sello o una mención en prensa."] },
        "DanzStak nunca pide un documento de identidad ni un selfie. Un EPK verificado muestra \"Artista verificado en DanzStak\"." ] },
      { id: "publish", q: "¿Cómo lo publico y lo comparto?", a: [
        "Toca Publicar EPK. Recibes un enlace público para copiar. En la página pública también tienes PDF de prensa, PDF completo y un código QR.",
        "Después de publicar, tus cambios vuelven a ser un borrador: las salas siguen viendo la última versión que publicaste hasta que publiques otra vez. Versiones publicadas las muestra en una lista, y puedes recuperar una." ] },
      { id: "private", q: "¿Puedo enseñárselo a alguien antes de publicar?", a: [
        "Sí. Crear enlace privado te da un enlace secreto. Cualquiera que lo tenga ve el dosier entero, incluidos los archivos privados. Cópialo cuando se muestre; puedes reemplazarlo o revocarlo en cualquier momento." ] },
      { id: "several", q: "¿Puedo tener más de un EPK?", a: [
        "Sí: hasta 5 para un mismo nombre de artista (por ejemplo, un directo y una sesión de DJ). Usa Mis EPK → + Nuevo EPK. Cada uno tiene su propio enlace." ] },
      { id: "fromFacebook", q: "¿Puedo rellenar mi EPK con mi descarga de Facebook?", a: [
        { steps: ["En Facebook: Configuración → Descargar tu información. Elige de 3 a 5 años, o menos si publicas mucho, y formato JSON (HTML, el predeterminado, también sirve). Cada archivo debe pesar menos de 2 GB. Luego descarga todos los archivos .zip cuando Facebook te escriba.", "En el Builder de EPK, Empieza aquí → Tráelo de Facebook → Rellenar desde mi descarga de Facebook. Elige todos los archivos .zip a la vez, en el teléfono o el ordenador.", "Tu dispositivo lee la descarga (2,5 GB tardan cerca de un minuto) y reconoce qué guarda cada archivo: tu perfil, publicaciones en tu biografía, en una Página que gestionas, en comunidades de Facebook, álbumes de fotos y eventos.", "La IA lee un texto breve de esas publicaciones y eventos y saca tus conciertos, próximas fechas, lanzamientos, formación, biografía y citas de prensa. Los enlaces de música y video y las fotos de tus publicaciones se encuentran en tu dispositivo.", "La IA marca solo los enlaces y videos que mejor te muestran, para que el kit no quede recargado; el resto espera en Mostrar más. Marca lo que va en tu EPK y toca Añadir a mi EPK. Las casillas vacías se rellenan, las listas solo reciben líneas nuevas y nada de lo que escribiste cambia. Las fotos entran solo si confirmas que puedes usarlas. Luego revisa y Guarda.", "Los vídeos que publicaste de tus conciertos, de tu propio sound system o de ti creando un tema: la IA también los marca (hasta 6) y se ven en tu EPK en Ver. A la IA solo van sus descripciones; los vídeos pasan de tu dispositivo directamente a tu EPK.", "La IA también mira tus fotos: elige tu mejor foto de prensa (para una banda toda la formación, para un DJ tú en la cabina) y la pone arriba en tu EPK, y reconoce logos, portadas y flyers para que cada uno vaya a su sitio. En Archivos de prensa, Elegir mi mejor foto de prensa hace lo mismo con las fotos que ya están en tu EPK."] },
        "La descarga nunca se sube. Mensajes, amigos, comentarios, búsquedas, inicios de sesión, anuncios y ubicación nunca se abren. Es gratis, 3 veces al día." ] },
      { id: "plot", q: "¿Puedo añadir un plano de escenario y un rider técnico?", a: [
        "Sí. Sube un PDF o una foto, o crea el plano y la lista de entradas en la página. Los DJ tienen un plano de cabina. Los riders son privados a menos que elijas mostrarlos." ] },
      { id: "aiEpk", q: "¿Qué hace \"Que lo haga la IA\"?", a: [
        "Das el nombre de tu proyecto y tu ciudad. La IA busca en la web, abre y lee las páginas que encuentra y los enlaces de tus publicaciones de Facebook, decide qué páginas son realmente tuyas (no de otro proyecto con el mismo nombre) y redacta el dosier entero. Añade también tu descarga de Facebook y usará tus publicaciones y eventos. No tienes que marcar nada; cada sección hecha por la IA queda marcada para que corrijas lo que esté mal antes de publicar.",
        "Incluye 3 reescrituras, todos los rediseños que quieras (3 cada 24 horas) y un correo de contratación.",
        "También muestra las imágenes que encontró en tus páginas: portadas de discos, fotos y tu logo. Toca las que no quieras, confirma que puedes usarlas, y entran en tu dosier. Puedes cambiarlas más tarde en Archivos de prensa.",
        "Va más allá de la primera página: cada disco, tema y mix al que enlazan tus páginas (SoundCloud, Mixcloud, Spotify, Apple Music, Deezer, Tidal, Beatport) da su portada, y cada video que marques da un fotograma.",
        "También busca en YouTube y Vimeo tus sets en vivo, videos y canal. Los tuyos llenan la sección Video de tu EPK, primero los sets en vivo.",
        "También busca en Mixcloud y en muchas tiendas y sitios de streaming. Para quitar una página equivocada, toca ¿Algo no está bien? Revisa las páginas antes de crear.",
        "Cuesta $6.30 ($5 + comisión). Los pagos son reales: se cobra a tu tarjeta." ] }
    ] },
    { id: "booking", title: "El Escenario", articles: [
      { id: "how", q: "¿Cómo funciona la contratación?", a: [
        { steps: ["Menú → El Escenario. Di dónde quieres tocar, en una frase, y toca Planear mi gira.", "Toca Buscar salas y añade las que te gusten a tu lista de contratación.", "Abre Revisar las salas elegidas. Para cada sala, aplica una propuesta, rellénala y toca Vista previa del correo exacto.", "Toca Aprobar y enviar. Cada correo lleva un enlace privado a tu EPK para esa sala."] },
        "Necesitas un EPK publicado con un nombre, una foto, una bio, un enlace de música, un video o una foto en directo y un contacto de contratación. Nunca se envía nada sin tu aprobación." ] },
      { id: "opencalls", q: "¿Dónde encuentro conciertos a los que apuntarme?", a: [
        "Music HQ → Convocatorias, o Menú → El Escenario → Convocatorias. Cada noche Sigmund busca festivales, salas, micros abiertos y concursos que buscan bandas y DJ, y lee cada uno en la página del organizador. Ves la fecha límite y, en rojo, cuándo hay que pagar. Arriba está tu lista: toca Añadir un concierto, o lee uno en la página de un festival con la extensión de Sigmund, compruébalo y guárdalo. Solo la ves tú.",
        "Inscribirme abre la página del organizador, y te inscribes allí. Proponerte es gratis: Proponerme gratis escribe una propuesta corta con el enlace de tu EPK, cambias lo que quieras y la copia para el formulario del organizador. DanzStak no envía nada por ti. Una convocatoria sale de la lista cuando pasa su fecha o su página deja de mostrarla." ] },
      { id: "credits", q: "¿Cuánto cuesta un correo de contratación?", a: [
        "Un correo de contratación usa un crédito. Un crédito cuesta $3.65 con todo incluido ($2.50 más la comisión de DanzStak). Toca Comprar créditos arriba en el Escenario o en tu panel de contratación para comprar 1, 5, 10 o 20.",
        "Si la sala no abre tu EPK en 30 días, o la dirección rebota, el crédito vuelve a tu saldo." ] },
      { id: "limits", q: "¿Hay límites de envío?", a: [
        { list: ["Como máximo 20 propuestas nuevas en 24 horas.", "El mismo contacto no puede recibir una propuesta nueva durante 30 días.", "Un recordatorio por propuesta, después de 5 días sin respuesta. Solo tú puedes enviarlo."] },
        "Así el correo de DanzStak no acaba en las carpetas de spam, y eso ayuda a todos los artistas." ] },
      { id: "replies", q: "¿Dónde llegan las respuestas?", a: [
        "En SYNC, en Contrataciones. Music HQ también muestra cuántas respuestas están esperando. Las salas pueden responder sin tener una cuenta de DanzStak." ] },
      { id: "opened", q: "¿Cómo sé que una sala miró mi EPK?", a: [
        "La tarjeta de cada sala muestra cuántas veces se abrió su enlace privado del EPK. DanzStak solo cuenta las veces que se abre el enlace; no rastrea si se abrió un correo." ] },
      { id: "unlock", q: "¿Qué es desbloquear un contacto?", a: [
        "El correo y el teléfono directos de algunas salas están ocultos. Desbloquear contacto de contratación los muestra por $1.80 con todo incluido. No se puede reembolsar una vez mostrado. Puedes desbloquear hasta 20 clubes en un pedido: la comisión se cobra una vez por pedido, así que 10 clubes cuestan $8.95." ] },
      { id: "stores", q: "¿Puedo llegar a las tiendas de discos?", a: [
        "Menú → Tiendas de discos encuentra tiendas independientes cerca de casa o en tu ruta y te ayuda a escribirles. Esos correos salen de tu propia app de correo, así que no hay comisión de DanzStak." ] }
    ] },
    { id: "tour", title: "Tour Manager y Music HQ", articles: [
      { id: "tm", q: "¿Qué hace el Tour Manager?", a: [
        "Mantiene tu gira en un solo lugar: el estado de cada sala, de Sin contactar a Confirmado y Tocado, un calendario de conciertos con fecha que avisa de las noches libres, y un presupuesto (combustible, hoteles, comidas, equipo) frente a los cachés confirmados.",
        "Cuando llegan las respuestas, Sugerir fechas propone un orden que acorta los trayectos. Nada cambia hasta que tocas Aceptar estas fechas." ] },
      { id: "hq", q: "¿Qué es Music HQ?", a: [
        "Tu panel: próximos conciertos, respuestas de contratación que esperan contestación, aperturas del EPK, créditos de email y recordatorios pendientes. Su botón principal es siempre tu siguiente paso: Crear EPK, Publicar EPK o Enviar una propuesta. Su calendario muestra tus conciertos: una contratación de DanzStak aparece sola cuando tiene fecha y está ofrecida o confirmada. Toca Añadir un concierto para poner también tus propias fechas (fecha, local, horarios, caché, enlace de entradas); se marcan como Reservado fuera de DanzStak y no se envía nada al local. Añadir al calendario las guarda en tu teléfono. Desde Eventos (la pestaña del calendario), Mi calendario lo abre." ] }
    ] },
    { id: "events", title: "Eventos y entradas", articles: [
      { id: "createEvent", q: "¿Cómo publico un evento?", a: [
        { steps: ["Abre Eventos y toca +.", "Añade el flyer: una imagen, o un video de 15 segundos o menos.", "Escribe el nombre, la fecha y la hora de inicio y la sala. El cartel, la hora de fin y la dirección son opcionales.", "Elige quién puede verlo y toca Crear evento. También se publica en Mix."] } ] },
      { id: "sell", q: "¿Cómo vendo entradas?", a: [
        "Activa Vende las entradas en DanzStak y pon un precio y un número de entradas para cada zona. Te quedas con el precio completo de la entrada; el comprador paga la comisión. Los eventos con entradas deben ser Públicos.",
        "O pega un enlace de venta externa (Eventbrite, Resident Advisor, etc.). Esas ventas siguen las condiciones de ese servicio.",
        "La venta de entradas es real: quien compra paga con tarjeta a través de Stripe." ] },
      { id: "named", q: "¿Qué son las entradas nominativas?", a: [
        "Por defecto cada entrada lleva el nombre legal del asistente y no se puede transferir, para frenar la reventa. Lleva un documento de identidad con foto que coincida. El promotor puede desactivar esto para un evento." ] },
      { id: "door", q: "¿Cómo funciona la puerta?", a: [
        "Los compradores reciben un correo con un código QR y un código corto que pueden decir en voz alta. El promotor tiene una lista de puerta en la página del evento: busca un nombre o un código, toca Registrar entrada, o imprime la lista." ] }
    ] },
    { id: "bazaar", title: "Bazaar y tu tienda", articles: [
      { id: "open", q: "¿Cómo abro una tienda?", a: [
        { steps: ["Abre el Bazaar y toca Mi tienda.", "Ponle nombre a tu tienda y guarda. Empieza como borrador privado.", "Añade una foto de escaparate y tus productos.", "Pon \"¿Quién puede verlo?\" en Publicado en mi perfil cuando estés listo."] },
        "Tu tienda se muestra en tu perfil y sus artículos en el Bazaar." ] },
      { id: "list", q: "¿Cómo pongo un artículo a la venta?", a: [
        "Añade un producto: nombre, descripción, una foto, precio ($0.50 o más), envío y cuántos tienes. Mientras escribes ves lo que paga el comprador y lo que recibes tú.",
        "Solo se pueden poner a la venta productos físicos. El envío no puede ser más alto que el precio. DanzStak nunca aloja archivos de música." ] },
      { id: "buy", q: "¿Ya puedo comprar y vender?", a: [
        "Sí. Los pagos son reales: quien compra paga con tarjeta a través de Stripe. Para vender, primero toca Cobrar con Stripe en Mi tienda." ] },
      { id: "paid", q: "¿Cómo me van a pagar?", a: [
        "A través de Stripe. Toca Cobrar con Stripe en Mi tienda; Stripe comprueba tu identidad y tus datos bancarios, y DanzStak nunca los ve. Recibes tu precio completo más tu envío." ] },
      { id: "movein", q: "¿Puedo traer mi stock de otra tienda?", a: [
        "Sí. Moving Day importa una exportación de Discogs, eBay o Shopify, o tu propia lista, de 100 artículos en 100, como borradores o ya publicados. Es gratis." ] },
      { id: "shopicon", q: "¿Puede Mi tienda tener su propio icono?", a: [
        { steps: ["En Android: mantén pulsado el icono de DanzStak en tu pantalla de inicio.", "Mi tienda aparece en la lista. Mantenla pulsada y arrástrala a tu pantalla de inicio.", "El icono de Mi tienda abre directamente la gestión de tu tienda."] } ] },
      { id: "aiShop", q: "¿Qué hace \"Borrador con IA\"?", a: [
        "Redacta el nombre y la descripción de tu tienda y 10 anuncios a partir de tus fotos. Tú revisas cada palabra y pones cada precio.",
        "Cuesta $6.30 ($5 + comisión). Los pagos son reales: se cobra a tu tarjeta." ] }
    ] },
    { id: "money", title: "Comisiones, pagos y reembolsos", articles: [
      { id: "fee", q: "¿Cuál es la comisión de DanzStak?", a: [
        "El 6% del precio, más $1 cuando el pedido es de menos de $30. La paga el comprador, que siempre ve el total antes de pagar. Nunca se cobra sobre el envío. Los vendedores y los promotores se quedan con su precio completo." ] },
      { id: "pay", q: "¿Cómo pago?", a: [
        "Con tarjeta a través de Stripe. Antes de pagar, DanzStak muestra el precio, la comisión, el total y la regla de reembolso, y marcas una casilla para continuar." ] },
      { id: "refund", q: "¿Puedo pedir un reembolso?", a: [
        "Lo que no has usado se reembolsa al precio menos la comisión de procesamiento de Stripe. DanzStak muestra primero el importe exacto y lo envía solo después de que aceptes. Una vez que usas lo que compraste (se envía un correo de contratación, se muestra un contacto, se hace un borrador con IA) no hay reembolso.",
        "Créditos de contratación sin usar: Tour Manager → Pedir reembolso. Para cualquier otra cosa, escribe a Ayuda." ] },
      { id: "test", q: "¿Se cobra dinero real hoy?", a: [
        "Sí. Los pagos son reales: todo lo que compras en DanzStak se cobra a tu tarjeta a través de Stripe." ] }
    ] },
    { id: "pivot", title: "Pivot: trae tus cosas", articles: [
      { id: "whatPivot", q: "¿Qué es Pivot?", a: [
        "Pivot pasa tus publicaciones y fotos de otra plataforma a DanzStak, usando el archivo de exportación que te da esa plataforma. DanzStak nunca te pide tu contraseña de allí y nunca inicia sesión por ti." ] },
      { id: "facebook", q: "¿Cómo traigo mis publicaciones de Facebook?", a: [
        { steps: ["En Facebook, descarga tu información en formato JSON. Pide de 3 a 5 años, o menos si publicas mucho. Cada archivo debe pesar menos de 2 GB.", "En DanzStak toca el icono de Pivot de la barra superior y elige Exportación de Facebook.", "Elige el archivo. DanzStak lo lee en tu teléfono y muestra lo que hay dentro.", "Elige qué traer. Si algunas publicaciones se compartieron desde otro sitio, inclúyelas o déjalas fuera con un toque. Luego toca Importar lo seleccionado."] },
        "Las publicaciones importadas conservan sus fechas originales y empiezan como Solo yo. Los archivos de audio nunca se importan. Tu cuenta de Facebook no cambia." ] },
      { id: "others", q: "¿Y qué pasa con Instagram y otras plataformas?", a: [
        { soon: "Hoy solo funcionan Facebook (publicaciones) y Discogs, eBay y Shopify (stock de tienda). Instagram y las demás todavía no están abiertas." } ] }
    ] },
    { id: "data", title: "Tus datos, privacidad y seguridad", articles: [
      { id: "own", q: "¿De quién es lo que publico?", a: [
        "Tuyo. DanzStak solo tiene el permiso que necesita para mostrar tu contenido, y ese permiso termina cuando lo eliminas." ] },
      { id: "download", q: "¿Cómo descargo mis datos?", a: [
        "Menú → Ajustes → Descargar mis datos te da un archivo con tus publicaciones, comentarios, reacciones y mensajes. Guarda también tus fotos y videos originales en tu propia copia de seguridad." ] },
      { id: "delete", q: "¿Cómo elimino mi cuenta?", a: [
        "Menú → Ajustes → Eliminar mi cuenta, o Editar perfil → Tus datos. Escribe DELETE para confirmar: se cierra tu sesión en todas partes y la cuenta se borra a los 7 días.",
        "Inicia sesión en esos 7 días y toca Conservar mi cuenta para conservarla. Después se borran tus publicaciones, fotos, vídeos, mensajes (también para la otra persona), EPK y tienda; una Tribe que fundaste pasa a otro Elder; los registros de entradas y ventas se quedan sin tu nombre. Descarga antes tus datos si quieres una copia." ] },
      { id: "privacy", q: "¿Qué puedo controlar?", a: [
        { list: ["Quién ve cada publicación, cada álbum y cada evento.", "Quién puede publicar en tu perfil y si tus amigos pueden etiquetarte.", "Si apareces en línea, y las confirmaciones de lectura en SYNC.", "Miembros bloqueados, ahorro de datos y movimiento reducido."] },
        "Están en Menú → Ajustes y en los ajustes propios de SYNC." ] },
      { id: "music", q: "¿Por qué no puedo subir una canción?", a: [
        "DanzStak nunca aloja archivos de música, para proteger los derechos de los artistas. Enlaza al lugar donde vive tu música. Los videos que has hecho tú están bien." ] },
      { id: "support", q: "¿Cómo consigo ayuda de una persona?", a: [
        "Menú → Ayuda. Elige una categoría, cuenta qué pasó y envía. Recibes un número de ticket. Nunca incluyas contraseñas, códigos ni datos de tarjeta." ] }
    ] }
  ];
  const ui = {
    title: "Centro de ayuda", search: "Buscar en la ayuda", back: "Atrás", empty: "No se encontró nada. Prueba con otra palabra, o escribe a Ayuda.", support: "Escribir a Ayuda",
    soon: "Todavía no está abierto", topics: "Temas", results: "Resultados", checked: "Comprobado con la app el 29 nov 2026",
    euroNote: "Precios en dólares estadounidenses: DanzStak cobra en dólares y tu banco hace la conversión. Los importes en euros son orientativos, al cambio del {date}.",
    share: "Compartir Cómo funciona DanzStak", shareText: "Cada producto de DanzStak con su precio final.", copied: "Enlace copiado. Pégalo donde quieras.",
    showMe: "Muéstrame cómo", guideSteps: "{n} pasos", guidePrev: "Paso anterior", guideNext: "Paso siguiente", guideStep: "Paso {n} de {total}",
    guideNote: "Imágenes de una contratación de prueba en DanzStak, con una banda y una sala inventadas. Las direcciones de correo están difuminadas."
  };
  window.danzstakHelp = window.danzstakHelp || {};
  window.danzstakHelp.es = { ui, sections };
})();
