console.log("ADMIN.JS CARGADO");

import { auth, db } from "./firebase.js";

import {
  getApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const funciones = getFunctions(
  getApp(),
  "us-central1"
);

const cambiarCorreoCliente = httpsCallable(
  funciones,
  "cambiarCorreoCliente"
);


// ======================================================
// EMAILJS
// ======================================================

emailjs.init({
  publicKey: "OidIPytrvyMhoNBMi"
});

console.log("✅ EmailJS cargado correctamente");

// ======================================================
// VARIABLES
// ======================================================

const listaAdmin = document.getElementById("listaAdmin");

let todosLosUsuarios = [];
let cantidadUsuariosAnterior = 0;

let contextoAudio = null;

// ======================================================
// NORMALIZAR TEXTO
// ======================================================

function normalizarTexto(texto) {

  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

}

// ======================================================
// SONIDO
// ======================================================

document.addEventListener("click", async () => {

  try {

    if (!contextoAudio) {
      contextoAudio = new AudioContext();
    }

    if (contextoAudio.state === "suspended") {
      await contextoAudio.resume();
    }

  } catch (error) {

    console.log("Audio no disponible:", error);

  }

}, { once: true });


async function reproducirSonido() {

  try {

    if (!contextoAudio) {
      contextoAudio = new AudioContext();
    }

    if (contextoAudio.state === "suspended") {
      await contextoAudio.resume();
    }

    const oscilador = contextoAudio.createOscillator();
    const ganancia = contextoAudio.createGain();

    oscilador.connect(ganancia);
    ganancia.connect(contextoAudio.destination);

    oscilador.frequency.value = 880;
    ganancia.gain.value = 0.3;

    oscilador.start();

    oscilador.stop(
      contextoAudio.currentTime + 0.3
    );

  } catch (error) {

    console.log(
      "No se pudo reproducir sonido:",
      error
    );

  }

}

// ======================================================
// CREAR PANEL DE USUARIOS
// ======================================================

function crearPanelUsuarios() {

  if (document.getElementById("panelUsuariosAdmin")) {
    return;
  }

  const panel = document.createElement("div");

  panel.id = "panelUsuariosAdmin";

  panel.style.margin = "30px 0";
  panel.style.padding = "25px";
  panel.style.background = "#f8faff";
  panel.style.borderRadius = "20px";
  panel.style.boxShadow = "0 10px 30px rgba(0,0,0,.12)";

  panel.innerHTML = `

    <h2 style="
      text-align:center;
      color:#003366;
      margin-bottom:20px;
    ">
      👥 Usuarios registrados
    </h2>

    <div style="
      background:linear-gradient(135deg,#003366,#0A84FF);
      color:white;
      border-radius:18px;
      padding:25px;
      text-align:center;
      margin-bottom:20px;
    ">

      <div style="
        font-size:18px;
        font-weight:bold;
      ">
        Total de clientes registrados
      </div>

      <div
        id="numeroUsuariosAdmin"
        style="
          font-size:48px;
          font-weight:bold;
          margin-top:5px;
        "
      >
        0
      </div>

    </div>

    <button
      id="btnMostrarUsuarios"
      type="button"
      style="
        width:100%;
        padding:15px;
        margin-bottom:12px;
        border:0;
        border-radius:12px;
        background:#003366;
        color:white;
        font-size:16px;
        font-weight:bold;
        cursor:pointer;
      "
    >
      👥 Mostrar todos los usuarios
    </button>

    <input
      id="buscarUsuarioAdmin"
      type="text"
      placeholder="Nombre, correo o código RG"
      autocomplete="off"
      style="
        width:100%;
        box-sizing:border-box;
        padding:15px;
        border:1px solid #ccc;
        border-radius:12px;
        font-size:16px;
        margin-bottom:12px;
      "
    >

    <button
      id="btnBuscarUsuarioAdmin"
      type="button"
      style="
        width:100%;
        padding:15px;
        border:0;
        border-radius:12px;
        background:#0A84FF;
        color:white;
        font-size:16px;
        font-weight:bold;
        cursor:pointer;
      "
    >
      🔎 Buscar usuario
    </button>

    <div
      id="resultadoUsuariosAdmin"
      style="margin-top:20px;"
    >

      <p style="
        text-align:center;
        color:#777;
      ">
        Escribe un nombre, correo o código RG para buscar.
      </p>

    </div>

  `;

  const encabezados =
    document.querySelectorAll("h2");

  let tituloPrealertas = null;

  encabezados.forEach((titulo) => {

    if (
      titulo.textContent.includes("Prealertas") ||
      titulo.textContent.includes("📦")
    ) {

      tituloPrealertas = titulo;

    }

  });

  if (tituloPrealertas) {

    tituloPrealertas.parentNode.insertBefore(
      panel,
      tituloPrealertas
    );

  } else {

    listaAdmin.parentNode.insertBefore(
      panel,
      listaAdmin
    );

  }

  document
    .getElementById("btnMostrarUsuarios")
    .addEventListener(
      "click",
      mostrarTodosLosUsuarios
    );

  document
    .getElementById("btnBuscarUsuarioAdmin")
    .addEventListener(
      "click",
      buscarUsuarios
    );

  document
    .getElementById("buscarUsuarioAdmin")
    .addEventListener(
      "keydown",
      (evento) => {

        if (evento.key === "Enter") {
          buscarUsuarios();
        }

      }
    );

}

// ======================================================
// CARGAR TODOS LOS USUARIOS
// ======================================================

async function cargarUsuarios() {

  const resultado =
    document.getElementById(
      "resultadoUsuariosAdmin"
    );

  if (resultado) {

    resultado.innerHTML = `
      <p style="text-align:center;">
        ⏳ Cargando usuarios...
      </p>
    `;

  }

  try {

    const snapshot =
      await getDocs(
        collection(db, "usuarios")
      );

    todosLosUsuarios = [];

    snapshot.forEach((documento) => {

      const datos =
        documento.data();

      todosLosUsuarios.push({

        id: documento.id,

        ...datos

      });

    });

    actualizarContador();

    console.log(
      "TOTAL USUARIOS:",
      todosLosUsuarios.length
    );

    if (resultado) {

      resultado.innerHTML = `

        <p style="
          text-align:center;
          color:#777;
        ">

          Hay
          <strong>
            ${todosLosUsuarios.length}
          </strong>
          usuarios registrados.

          <br><br>

          Usa el buscador o pulsa
          "Mostrar todos los usuarios".

        </p>

      `;

    }

  } catch (error) {

    console.error(
      "ERROR CARGANDO USUARIOS:",
      error
    );

    if (resultado) {

      resultado.innerHTML = `

        <p style="
          text-align:center;
          color:red;
        ">

          ❌ Error cargando usuarios.

          <br>

          ${error.message}

        </p>

      `;

    }

  }

}

// ======================================================
// ACTUALIZAR CONTADOR
// ======================================================

function actualizarContador() {

  const contador =
    document.getElementById(
      "numeroUsuariosAdmin"
    );

  if (contador) {

    contador.textContent =
      todosLosUsuarios.length;

  }

}

// ======================================================
// MOSTRAR TODOS LOS USUARIOS
// ======================================================

function mostrarTodosLosUsuarios() {

  if (todosLosUsuarios.length === 0) {

    const resultado =
      document.getElementById(
        "resultadoUsuariosAdmin"
      );

    resultado.innerHTML = `

      <p style="
        text-align:center;
        color:red;
      ">

        ❌ No hay usuarios registrados.

      </p>

    `;

    return;

  }

  pintarUsuarios(
    todosLosUsuarios
  );

}

// ======================================================
// BUSCADOR PRINCIPAL - CÓDIGO, CORREO O TRACKING
// ======================================================

function buscarPrincipal() {

  const input =
    document.getElementById("buscar");

  const textoOriginal =
    input.value.trim();

  if (!textoOriginal) {

    alert(
      "✏️ Escribe un código RG, correo o tracking."
    );

    return;

  }

  const busqueda =
    normalizarTexto(textoOriginal);

  const paquetesEncontrados =
    Object.values(datosPrealertas).filter(
      (paquete) => {

        const tracking =
          normalizarTexto(
            paquete.tracking
          );

        const correo =
          normalizarTexto(
            paquete.correo ||
            (paquete.cliente &&
             (
               paquete.cliente.correo ||
               paquete.cliente.email
             ))
          );

        const codigo =
          normalizarTexto(
            paquete.cliente &&
            paquete.cliente.codigo
          );

        return (
          tracking.includes(busqueda) ||
          correo.includes(busqueda) ||
          codigo.includes(busqueda)
        );

      }
    );

  if (paquetesEncontrados.length === 0) {

    alert(
      "❌ No se encontró ningún paquete con:\n\n" +
      textoOriginal
    );

    return;

  }

  const paquete =
    paquetesEncontrados[0];

  const id =
    paquete.id;

  const tarjeta =
    document.getElementById(
      "tarjetaPaquete-" + id
    );

  if (tarjeta) {

    tarjeta.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    tarjeta.style.outline =
      "4px solid #0A84FF";

    setTimeout(() => {

      tarjeta.style.outline = "";

    }, 3000);

  }

}
// ======================================================
// BUSCAR USUARIO
// ======================================================

function buscarUsuarios() {

  const input =
    document.getElementById(
      "buscarUsuarioAdmin"
    );

  const resultado =
    document.getElementById(
      "resultadoUsuariosAdmin"
    );

  const textoOriginal =
    input.value.trim();

  if (!textoOriginal) {

    resultado.innerHTML = `

      <p style="
        text-align:center;
        color:#777;
      ">

        ✏️ Escribe un nombre,
        correo o código RG.

      </p>

    `;

    return;

  }

  const busqueda =
    normalizarTexto(
      textoOriginal
    );

  const encontrados =
    todosLosUsuarios.filter(
      (usuario) => {

        const nombre =
          normalizarTexto(
            usuario.nombre
          );

        const apellido =
          normalizarTexto(
            usuario.apellido
          );

        const nombreCompleto =
          normalizarTexto(
            `${usuario.nombre || ""} ${usuario.apellido || ""}`
          );

        const correo =
          normalizarTexto(
            usuario.correo ||
            usuario.email
          );

        const codigo =
          normalizarTexto(
            usuario.codigo
          );

        return (

          nombre.includes(busqueda) ||

          apellido.includes(busqueda) ||

          nombreCompleto.includes(busqueda) ||

          correo.includes(busqueda) ||

          codigo.includes(busqueda)

        );

      }
    );

  if (encontrados.length === 0) {

    resultado.innerHTML = `

      <div style="
        text-align:center;
        padding:20px;
      ">

        <div style="
          font-size:40px;
        ">
          ❌
        </div>

        <strong>
          No se encontraron usuarios
        </strong>

        <p style="color:#777;">
          Búsqueda:
          ${textoOriginal}
        </p>

      </div>

    `;

    return;

  }

  pintarUsuarios(
    encontrados
  );

}

// ======================================================
// PINTAR USUARIOS
// ======================================================

function pintarUsuarios(usuarios) {

  const resultado =
    document.getElementById(
      "resultadoUsuariosAdmin"
    );

  resultado.innerHTML = `

    <p style="
      text-align:center;
      color:#003366;
      font-weight:bold;
      margin-bottom:20px;
    ">

      👥
      ${usuarios.length}
      usuario(s) encontrado(s)

    </p>

  `;

  usuarios.forEach((usuario) => {

    const tarjeta =
      document.createElement("div");

    tarjeta.style.background =
      "#ffffff";

    tarjeta.style.border =
      "1px solid #ddd";

    tarjeta.style.borderRadius =
      "15px";

    tarjeta.style.padding =
      "18px";

    tarjeta.style.marginBottom =
      "15px";

    tarjeta.style.boxShadow =
      "0 5px 15px rgba(0,0,0,.08)";

    const nombre =
      usuario.nombre ||
      "Sin nombre";

    const apellido =
      usuario.apellido ||
      "";

    const correo =
      usuario.correo ||
      usuario.email ||
      "Sin correo";

    const codigo =
      usuario.codigo ||
      "Sin código";

    const telefono =
      usuario.telefono ||
      "Sin teléfono";

    tarjeta.innerHTML = `

      <h3 style="
        color:#003366;
        margin-top:0;
      ">

        👤
        ${nombre}
        ${apellido}

      </h3>

      <p>
        <strong>📦 Código RG:</strong>
        ${codigo}
      </p>

      <p>
        <strong>📧 Correo:</strong>
        ${correo}
      </p>

      <p>
        <strong>📱 Teléfono:</strong>
        ${telefono}
      </p>

    `;

   const botonCambiarCorreo =
      document.createElement("button");

    botonCambiarCorreo.type = "button";

    botonCambiarCorreo.textContent =
      "📧 Cambiar correo del cliente";

    botonCambiarCorreo.style.width = "100%";
    botonCambiarCorreo.style.padding = "12px";
    botonCambiarCorreo.style.marginTop = "12px";
    botonCambiarCorreo.style.border = "0";
    botonCambiarCorreo.style.borderRadius = "10px";
    botonCambiarCorreo.style.background = "#003366";
    botonCambiarCorreo.style.color = "white";
    botonCambiarCorreo.style.fontWeight = "bold";
    botonCambiarCorreo.style.cursor = "pointer";

    botonCambiarCorreo.addEventListener(
      "click",
      () => cambiarCorreoDeUsuario(usuario)
    );

    tarjeta.appendChild(botonCambiarCorreo);
    
    resultado.appendChild(
      tarjeta
    );

  });

}

// ======================================================
// CAMBIAR CORREO DEL CLIENTE
// ======================================================

async function cambiarCorreoDeUsuario(usuario) {

  if (!usuario.uid) {
    alert(
      "❌ Este cliente no tiene un UID registrado. No se puede cambiar el correo."
    );
    return;
  }

  const correoActual =
    usuario.correo || usuario.email || "";

  const nuevoCorreoIngresado = prompt(
    "📧 Correo actual:\n" +
    correoActual +
    "\n\nEscribe el nuevo correo del cliente:"
  );

  if (nuevoCorreoIngresado === null) {
    return;
  }

  const nuevoCorreo =
    nuevoCorreoIngresado.trim().toLowerCase();

  if (!nuevoCorreo) {
    alert("Debes escribir un correo electrónico.");
    return;
  }

  const formatoCorreo =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!formatoCorreo.test(nuevoCorreo)) {
    alert("❌ El formato del correo no es válido.");
    return;
  }

  if (
    nuevoCorreo === correoActual.trim().toLowerCase()
  ) {
    alert("El nuevo correo es igual al correo actual.");
    return;
  }

  const confirmar = confirm(
    "¿Confirmas el cambio de correo?\n\n" +
    "Correo actual: " + correoActual +
    "\nNuevo correo: " + nuevoCorreo
  );

  if (!confirmar) {
    return;
  }

  try {

    const respuesta = await cambiarCorreoCliente({
      uid: usuario.uid,
      nuevoCorreo: nuevoCorreo
    });

    alert(
      "✅ " + respuesta.data.mensaje
    );

  } catch (error) {

    console.error(
      "ERROR CAMBIANDO CORREO DEL CLIENTE:",
      error
    );

    alert(
      "❌ No se pudo cambiar el correo.\n\n" +
      (error.message || "Error desconocido.")
    );

  }

}

// ======================================================
// ESCUCHAR NUEVOS USUARIOS EN TIEMPO REAL
// ======================================================

onSnapshot(
  collection(db, "usuarios"),

  async (snapshot) => {

    const cantidadActual =
      snapshot.size;

    if (
      cantidadUsuariosAnterior > 0 &&
      cantidadActual >
        cantidadUsuariosAnterior
    ) {

      const nuevos =
        cantidadActual -
        cantidadUsuariosAnterior;

      await reproducirSonido();

      alert(
        "🔔 ¡Nuevo cliente registrado!\n\n" +
        "Se registraron " +
        nuevos +
        " cliente(s) nuevo(s)."
      );

    }

    cantidadUsuariosAnterior =
      cantidadActual;

    todosLosUsuarios = [];

    snapshot.forEach((documento) => {

      todosLosUsuarios.push({

        id: documento.id,

        ...documento.data()

      });

    });

    actualizarContador();

  },

  (error) => {

    console.error(
      "ERROR EN TIEMPO REAL:",
      error
    );

  }

);

// ======================================================
// VARIABLES DEL TABLERO DE PREALERTAS
// ======================================================

let datosPrealertas = {};

// ======================================================
// INVENTARIO DE BODEGA - RÁPIDO GLOBAL
// ======================================================

const COLECCION_INVENTARIO_RG = "inventarioBodega";
const COLECCION_CAJAS_RG = "cajasBodega";
const COLECCION_MOVIMIENTOS_RG = "movimientosBodega";

const MAX_PAQUETES_POR_CAJA_RG = 20;

let datosInventarioBodegaRG = {};
let cajasInventarioBodegaRG = {};
let inventarioCargadoRG = false;

// ======================================================
// CONTADORES DE PAQUETES POR CLIENTE
// ======================================================

let conteosPrealertasPorUid = {};


// ======================================================
// RECALCULAR PAQUETES DE CADA CLIENTE
// ======================================================

function recalcularConteosPorCliente() {

  conteosPrealertasPorUid = {};

  Object.values(datosPrealertas).forEach(
    paquete => {

      const uid = paquete.uid;

      if (!uid) {
        return;
      }

      if (!conteosPrealertasPorUid[uid]) {

        conteosPrealertasPorUid[uid] = {
          prealertados: 0,
          bodega: 0,
          venezuela: 0
        };

      }

      const estado =
        paquete.estado || "Prealertado";

      if (estado === "Prealertado") {

        conteosPrealertasPorUid[uid].prealertados++;

      } else if (estado === "Recibido en bodega") {

        conteosPrealertasPorUid[uid].bodega++;

      } else if (estado === "Llegó a Venezuela") {

        conteosPrealertasPorUid[uid].venezuela++;

      }

    }
  );

}

let escuchaPrealertasActiva = false;

// ======================================================
// INVENTARIO RG - CONTROL CENTRAL DE ENTRADAS Y SALIDAS
// ======================================================

async function cambiarEstadoConInventarioRG(
  prealertaId,
  nuevoEstado
) {

  const prealertaRef = doc(db, "prealertas", prealertaId);

  const inventarioRef = doc(
    db,
    COLECCION_INVENTARIO_RG,
    prealertaId
  );

  const movimientoRef = doc(
    collection(db, COLECCION_MOVIMIENTOS_RG)
  );

  const configRef = doc(
    db,
    "configuracionBodega",
    "estado"
  );

  // ==========================================
// BUSCAR CLIENTE FUERA DE LA TRANSACCIÓN
// ==========================================

const prealertaInicialSnap =
  await getDoc(prealertaRef);

if (!prealertaInicialSnap.exists()) {
  throw new Error("No se encontró la prealerta.");
}

const paqueteInicial = prealertaInicialSnap.data();

const uidInicial =
  paqueteInicial.uid ||
  paqueteInicial.cliente?.uid ||
  "";

if (!uidInicial) {
  throw new Error("El paquete no tiene un cliente asociado.");
}

const consultaUsuario = query(
  collection(db, "usuarios"),
  where("uid", "==", uidInicial)
);

const usuarioSnap = await getDocs(consultaUsuario);

const datosUsuario = usuarioSnap.empty
  ? {}
  : usuarioSnap.docs[0].data();
  
  const resultado = await runTransaction(db, async (transaction) => {
    
    // ==========================================
    // LECTURAS INICIALES
    // ==========================================

    const prealertaSnap =
      await transaction.get(prealertaRef);

    if (!prealertaSnap.exists()) {
      throw new Error("No se encontró la prealerta.");
    }

    const paquete = prealertaSnap.data();

    const estadoActual =
      paquete.estado || "Prealertado";

    const uid =
  paquete.uid ||
  paquete.cliente?.uid ||
  "";
    
    if (!uid) {
      throw new Error("El paquete no tiene un cliente asociado.");
    }

    if (uid !== uidInicial) {
  throw new Error(
    "El cliente de la prealerta ha cambiado. Intenta nuevamente."
  );
}
    

    
  const inventarioSnap =
      await transaction.get(inventarioRef);

    const clienteRef = doc(
      db,
      "clientesBodega",
      uid
    );

    const clienteSnap =
      await transaction.get(clienteRef);

    const configSnap =
      await transaction.get(configRef);

 const nombreCliente =
  datosUsuario.nombre ||
  paquete.nombreCliente ||
  paquete.nombre ||
  paquete.cliente?.nombre ||
  (
    typeof paquete.cliente === "string"
      ? paquete.cliente
      : "Cliente"
  );
    
    const tracking =
      paquete.tracking || "Sin tracking";

    const datosCliente = clienteSnap.exists()
      ? clienteSnap.data()
      : {};

    const cajasCliente =
      datosCliente.cajas || {};

    // ==========================================
    // ENTRADA A BODEGA
    // ==========================================

    if (nuevoEstado === "Recibido en bodega") {

    if (
  estadoActual !== "Prealertado" &&
  estadoActual !== "Llegó a Venezuela"
) {
      
        throw new Error(
          "Este paquete no está en estado Prealertado."
        );
      }

      if (
        inventarioSnap.exists() &&
        inventarioSnap.data().activo === true
      ) {
        throw new Error(
          "Este paquete ya está registrado en el inventario."
        );
      }

      const maxCaja = configSnap.exists()
        ? Number(configSnap.data().maxCaja) || 0
        : 0;

      const cajas = [];

      // Leer las cajas existentes antes de escribir.

      for (let numero = 1; numero <= maxCaja; numero++) {

        const cajaRef = doc(
          db,
          COLECCION_CAJAS_RG,
          "caja_" + numero
        );

        const cajaSnap =
          await transaction.get(cajaRef);

        cajas.push({
          numero: numero,
          ref: cajaRef,
          ocupados: cajaSnap.exists()
            ? Number(cajaSnap.data().ocupados) || 0
            : 0
        });

      }

      let cajaElegida = null;

      // ==========================================
      // PRIORIDAD 1: RECUPERAR CAJA ORIGINAL
      // ==========================================

      if (
        estadoActual === "Llegó a Venezuela" &&
        inventarioSnap.exists()
      ) {

        const cajaOriginal = Number(
          inventarioSnap.data().cajaNumero
        );

        cajaElegida = cajas.find(item =>
          item.numero === cajaOriginal &&
          item.ocupados < MAX_PAQUETES_POR_CAJA_RG
        );

      }

      // ==========================================
      // PRIORIDAD 2: CAJA DONDE YA TENGA PAQUETES
      // ==========================================

      if (!cajaElegida) {

        const numerosCliente = Object.keys(cajasCliente)
          .filter(numero => Number(cajasCliente[numero]) > 0)
          .map(Number)
          .sort((a, b) => a - b);

        for (const numero of numerosCliente) {

          const caja = cajas.find(item =>
            item.numero === numero &&
            item.ocupados < MAX_PAQUETES_POR_CAJA_RG
          );

          if (caja) {
            cajaElegida = caja;
            break;
          }

        }

      }

      // ==========================================
      // PRIORIDAD 3: CUALQUIER CAJA DISPONIBLE
      // ==========================================

      if (!cajaElegida) {

        cajaElegida = cajas.find(item =>
          item.ocupados < MAX_PAQUETES_POR_CAJA_RG
        );

      }

      
      let crearCajaNueva = false;

      // Si todas están llenas, crear la siguiente.

      if (!cajaElegida) {

        const numeroNuevo = maxCaja + 1;

        const cajaRef = doc(
          db,
          COLECCION_CAJAS_RG,
          "caja_" + numeroNuevo
        );

        const cajaSnap =
          await transaction.get(cajaRef);

        if (cajaSnap.exists()) {
          throw new Error(
            "La siguiente caja ya existe. Revisa la numeración del inventario."
          );
        }

        cajaElegida = {
          numero: numeroNuevo,
          ref: cajaRef,
          ocupados: 0
        };

        crearCajaNueva = true;

      }

      // ==========================================
      // ESCRITURAS DE ENTRADA
      // ==========================================

      const cajasActualizadas = {
        ...cajasCliente
      };

      cajasActualizadas[cajaElegida.numero] =
        (Number(cajasActualizadas[cajaElegida.numero]) || 0) + 1;

      const totalCliente =
        (Number(datosCliente.total) || 0) + 1;

      transaction.set(inventarioRef, {
        prealertaId: prealertaId,
        tracking: tracking,
        uid: uid,
        nombreCliente: nombreCliente,
        cajaNumero: cajaElegida.numero,
        activo: true,
        fechaIngreso: serverTimestamp(),
        fechaSalida: null
      });

      transaction.set(cajaElegida.ref, {
        numero: cajaElegida.numero,
        ocupados: cajaElegida.ocupados + 1,
        actualizadaEn: serverTimestamp()
      }, { merge: true });

      transaction.set(clienteRef, {
        uid: uid,
        nombreCliente: nombreCliente,
        total: totalCliente,
        cajas: cajasActualizadas,
        actualizadaEn: serverTimestamp()
       });

      if (crearCajaNueva) {
        transaction.set(configRef, {
          maxCaja: cajaElegida.numero,
          actualizadaEn: serverTimestamp()
        }, { merge: true });
      }

      transaction.update(prealertaRef, {
        estado: nuevoEstado,
        fechaRecepcionBodega: serverTimestamp()
      });


    const esDevolucion =
  estadoActual === "Llegó a Venezuela";

transaction.set(movimientoRef, {
  prealertaId: prealertaId,
  tracking: tracking,
  uid: uid,
  nombreCliente: nombreCliente,
  tipo: esDevolucion ? "devolucion" : "entrada",
  cajaDestino: cajaElegida.numero,
  estadoAnterior: estadoActual,
  estadoNuevo: nuevoEstado,
  fecha: serverTimestamp()
});

return {
  tipo: esDevolucion ? "devolucion" : "entrada",
  cliente: nombreCliente,
  tracking: tracking,
  cajaNumero: cajaElegida.numero,
  cajaCreada: crearCajaNueva,
  paquetesCliente: totalCliente
};

}
      
    // ==========================================
    // SALIDA DE BODEGA
    // ==========================================

    if (nuevoEstado === "Llegó a Venezuela") {

      if (estadoActual !== "Recibido en bodega") {
        throw new Error(
          "Este paquete no está registrado como recibido en bodega."
        );
      }

      // ==========================================
      // SALIDA DE PAQUETE ANTIGUO SIN INVENTARIO
      // ==========================================

     if (
  !inventarioSnap.exists() ||
  inventarioSnap.data().activo !== true
) {
       
        transaction.update(prealertaRef, {
          estado: nuevoEstado,
          fechaLlegadaVenezuela: serverTimestamp()
        });

        transaction.set(movimientoRef, {
          prealertaId: prealertaId,
          tracking: tracking,
          uid: uid,
          nombreCliente: nombreCliente,
          tipo: "salida_antigua",
          cajaOrigen: null,
          estadoAnterior: estadoActual,
          estadoNuevo: nuevoEstado,
          fecha: serverTimestamp()
        });

        return {
          tipo: "salida_antigua",
          cliente: nombreCliente,
          tracking: tracking,
          cajaNumero: null,
          paquetesCliente: Number(datosCliente.total) || 0
        };

      }
      
     
      const inventario = inventarioSnap.data();

      const numeroCaja = Number(inventario.cajaNumero);

      const cajaRef = doc(
        db,
        COLECCION_CAJAS_RG,
        "caja_" + numeroCaja
      );

      const cajaSnap =
        await transaction.get(cajaRef);

      if (!cajaSnap.exists()) {
        throw new Error(
          "No se encontró la caja asignada al paquete."
        );
      }

      const ocupados =
        Number(cajaSnap.data().ocupados) || 0;

      if (ocupados <= 0) {
        throw new Error(
          "El contador de la caja no es válido."
        );
      }

      const cajasActualizadas = {
        ...cajasCliente
      };

      const cantidadEnCaja =
        Number(cajasActualizadas[numeroCaja]) || 0;

      if (cantidadEnCaja <= 0) {
        throw new Error(
          "No se encontró la asignación del cliente en esa caja."
        );
      }

      if (cantidadEnCaja === 1) {
        delete cajasActualizadas[numeroCaja];
      } else {
        cajasActualizadas[numeroCaja] =
          cantidadEnCaja - 1;
      }

      const totalCliente = Math.max(
        0,
        (Number(datosCliente.total) || 0) - 1
      );

      // ==========================================
      // ESCRITURAS DE SALIDA
      // ==========================================

      transaction.update(inventarioRef, {
        activo: false,
        fechaSalida: serverTimestamp()
      });

      transaction.update(cajaRef, {
        ocupados: ocupados - 1,
        actualizadaEn: serverTimestamp()
      });

      transaction.set(clienteRef, {
        uid: uid,
        nombreCliente: nombreCliente,
        total: totalCliente,
        cajas: cajasActualizadas,
        actualizadaEn: serverTimestamp()
       });

      transaction.update(prealertaRef, {
        estado: nuevoEstado,
        fechaLlegadaVenezuela: serverTimestamp()
      });

      transaction.set(movimientoRef, {
        prealertaId: prealertaId,
        tracking: tracking,
        uid: uid,
        nombreCliente: nombreCliente,
        tipo: "salida",
        cajaOrigen: numeroCaja,
        estadoAnterior: estadoActual,
        estadoNuevo: nuevoEstado,
        fecha: serverTimestamp()
      });

      return {
        tipo: "salida",
        cliente: nombreCliente,
        tracking: tracking,
        cajaNumero: numeroCaja,
        paquetesCliente: totalCliente
      };

    }

    throw new Error(
      "El estado seleccionado no está permitido por el inventario."
    );

});

  // ACTUALIZAR RESUMEN GENERAL DE BODEGA

  await actualizarResumenInventarioRG();

  return resultado;

}

// ======================================================
// INVENTARIO RG - BUSCAR CAJA
// ======================================================

async function buscarCajaInventarioRG() {

  const numeroCaja = Number(
    document.getElementById("buscarCajaInventario").value
  );

  const resultado = document.getElementById(
    "resultadoCajaInventario"
  );

  if (!Number.isInteger(numeroCaja) || numeroCaja < 1) {
    resultado.textContent = "Introduce un número de caja válido.";
    return;
  }

  resultado.textContent = "Buscando paquetes...";

  try {

    const consulta = query(
      collection(db, COLECCION_INVENTARIO_RG),
      where("cajaNumero", "==", numeroCaja),
      where("activo", "==", true)
    );

    const paquetesSnap = await getDocs(consulta);

    resultado.innerHTML = "";

    if (paquetesSnap.empty) {
      resultado.textContent =
        "La caja " + numeroCaja + " está vacía.";
      return;
    }

    const titulo = document.createElement("h3");
    titulo.textContent = "📦 Caja " + numeroCaja;
    resultado.appendChild(titulo);

    const lista = document.createElement("div");

    paquetesSnap.forEach(documento => {

      const paquete = documento.data();

      const tarjeta = document.createElement("div");

      tarjeta.style.padding = "10px";
      tarjeta.style.marginBottom = "8px";
      tarjeta.style.border = "1px solid #ddd";
      tarjeta.style.borderRadius = "8px";

      const cliente = document.createElement("p");
      cliente.textContent =
        "Cliente: " + (paquete.nombreCliente || "Sin nombre");

      const tracking = document.createElement("p");
      tracking.textContent =
        "Tracking: " + (paquete.tracking || "Sin tracking");

      tarjeta.appendChild(cliente);
      tarjeta.appendChild(tracking);

      lista.appendChild(tarjeta);

    });

    resultado.appendChild(lista);

    const total = document.createElement("p");
    total.textContent =
      "Total: " + paquetesSnap.size + " paquetes de 20.";
    resultado.appendChild(total);

  } catch (error) {

    console.error("Error buscando caja:", error);

    resultado.textContent =
      "No se pudo consultar la caja. Revisa la conexión.";

  }

}

// CONECTAR BOTÓN DE BÚSQUEDA DE CAJAS

const btnBuscarCajaRG =
  document.getElementById("btnBuscarCajaInventario");

if (btnBuscarCajaRG) {
  btnBuscarCajaRG.addEventListener(
    "click",
    buscarCajaInventarioRG
  );
}

// ======================================================
// INVENTARIO RG - BUSCAR CLIENTE
// ======================================================

async function buscarClienteInventarioRG() {

  const busqueda = document.getElementById(
    "buscarClienteInventario"
  ).value.trim();

  const resultado = document.getElementById(
    "resultadoClienteInventario"
  );

  if (!busqueda) {
    resultado.textContent = "Introduce el nombre o código del cliente.";
    return;
  }

  resultado.textContent = "Buscando cliente...";

  try {

    // BUSCAR POR CÓDIGO RG

    let usuarioSnap = await getDocs(
      query(
        collection(db, "usuarios"),
        where("codigo", "==", busqueda.toUpperCase())
      )
    );

    // SI NO APARECE, BUSCAR POR NOMBRE

    if (usuarioSnap.empty) {

      usuarioSnap = await getDocs(
        query(
          collection(db, "usuarios"),
          where("nombre", "==", busqueda)
        )
      );

    }

    if (usuarioSnap.empty) {
      resultado.textContent = "No se encontró ese cliente.";
      return;
    }

    const usuario = usuarioSnap.docs[0].data();

    const uidCliente = usuario.uid;

    if (!uidCliente) {
      resultado.textContent = "El cliente no tiene UID registrado.";
      return;
    }

    // BUSCAR SUS PAQUETES ACTIVOS

    const consultaInventario = query(
      collection(db, COLECCION_INVENTARIO_RG),
      where("uid", "==", uidCliente)
    );

    const paquetesSnap = await getDocs(consultaInventario);

    const paquetesActivos = [];

    paquetesSnap.forEach(documento => {

      const paquete = documento.data();

      if (paquete.activo === true) {
        paquetesActivos.push(paquete);
      }

    });

    resultado.innerHTML = "";

    const titulo = document.createElement("h3");

    titulo.textContent = "👤 " + usuario.nombre;

    resultado.appendChild(titulo);

    if (paquetesActivos.length === 0) {

      resultado.appendChild(
        document.createTextNode(
          "Este cliente no tiene paquetes almacenados."
        )
      );

      return;

    }

    const cajas = {};

    paquetesActivos.forEach(paquete => {

      const numeroCaja = paquete.cajaNumero;

      if (!cajas[numeroCaja]) {
        cajas[numeroCaja] = [];
      }

      cajas[numeroCaja].push(paquete);

    });

    Object.keys(cajas).forEach(numeroCaja => {

      const seccion = document.createElement("div");

      seccion.style.padding = "12px";
      seccion.style.marginBottom = "10px";
      seccion.style.border = "1px solid #ddd";
      seccion.style.borderRadius = "8px";

      const encabezado = document.createElement("h4");

      encabezado.textContent =
        "📦 Caja " + numeroCaja +
        " - " + cajas[numeroCaja].length + " paquetes";

      seccion.appendChild(encabezado);

      cajas[numeroCaja].forEach(paquete => {

        const tracking = document.createElement("p");

        tracking.textContent =
          "Tracking: " + (paquete.tracking || "Sin tracking");

        seccion.appendChild(tracking);

      });

      resultado.appendChild(seccion);

    });

    const total = document.createElement("h4");

    total.textContent =
      "Total almacenado: " + paquetesActivos.length + " paquetes.";

    resultado.appendChild(total);

  } catch (error) {

    console.error("Error buscando cliente:", error);

    resultado.textContent =
      "No se pudo consultar el inventario del cliente.";

  }

}

// CONECTAR BOTÓN DE BÚSQUEDA DE CLIENTES

const btnBuscarClienteRG =
  document.getElementById("btnBuscarClienteInventario");

if (btnBuscarClienteRG) {
  btnBuscarClienteRG.addEventListener(
    "click",
    buscarClienteInventarioRG
  );
}

// ======================================================
// INVENTARIO RG - RESUMEN GENERAL
// ======================================================

async function actualizarResumenInventarioRG() {

  const resumen = document.getElementById(
    "resumenInventarioRG"
  );

  if (!resumen) return;

  resumen.textContent = "Actualizando inventario...";

  try {

    const configRef = doc(
      db,
      "configuracionBodega",
      "estado"
    );

    const configSnap = await getDoc(configRef);

    const maxCaja = configSnap.exists()
      ? Number(configSnap.data().maxCaja) || 0
      : 0;

    const cajasSnap = await getDocs(
      collection(db, COLECCION_CAJAS_RG)
    );

    let paquetesAlmacenados = 0;
    let cajasOcupadas = 0;
    let cajasVacias = 0;

    cajasSnap.forEach(documento => {

      const caja = documento.data();

      const ocupados =
        Number(caja.ocupados) || 0;

      paquetesAlmacenados += ocupados;

      if (ocupados > 0) {
        cajasOcupadas++;
      } else {
        cajasVacias++;
      }

    });

    const capacidadTotal =
      maxCaja * MAX_PAQUETES_POR_CAJA_RG;

    const espaciosDisponibles = Math.max(
      0,
      capacidadTotal - paquetesAlmacenados
    );

    const porcentaje = capacidadTotal > 0
      ? Math.round(
          paquetesAlmacenados / capacidadTotal * 100
        )
      : 0;

    resumen.innerHTML = `
      <h3>📦 Resumen de bodega</h3>

      <p>
        <strong>Paquetes almacenados:</strong>
        ${paquetesAlmacenados}
      </p>

      <p>
        <strong>Cajas creadas:</strong>
        ${maxCaja}
      </p>

      <p>
        <strong>Cajas ocupadas:</strong>
        ${cajasOcupadas}
      </p>

      <p>
        <strong>Cajas vacías:</strong>
        ${cajasVacias}
      </p>

      <p>
        <strong>Espacios disponibles:</strong>
        ${espaciosDisponibles}
      </p>

      <p>
        <strong>Ocupación de bodega:</strong>
        ${porcentaje}%
      </p>
    `;

  } catch (error) {

    console.error(
      "Error actualizando resumen:",
      error
    );

    resumen.textContent =
      "No se pudo actualizar el resumen del inventario.";

  }

}

// ======================================================
// CREAR TABLERO DE 3 COLUMNAS
// ======================================================

function crearTableroPrealertas() {

  const contenedorAnterior =
    document.getElementById(
      "tableroPrealertasAdmin"
    );

  if (contenedorAnterior) {
    return;
  }

  if (!listaAdmin) {
    console.error(
      "No existe listaAdmin."
    );
    return;
  }

  const tablero =
    document.createElement("div");

  tablero.id =
    "tableroPrealertasAdmin";

  tablero.style.width =
    "100%";

  tablero.style.boxSizing =
    "border-box";

  tablero.style.marginTop =
    "20px";

  tablero.style.display =
    "grid";

  tablero.style.gridTemplateColumns =
    "repeat(3, minmax(280px, 1fr))";

  tablero.style.gap =
    "20px";

  tablero.innerHTML = `

    <!-- ========================================= -->
    <!-- PREALERTADOS -->
    <!-- ========================================= -->

    <div
      id="columnaPrealertados"
      style="
        background:#f4f6f8;
        border-radius:18px;
        padding:15px;
        min-height:300px;
        box-sizing:border-box;
      "
    >

      <div style="
        background:#003366;
        color:white;
        padding:16px;
        border-radius:14px;
        text-align:center;
        margin-bottom:15px;
      ">

        <div style="
          font-size:25px;
          margin-bottom:5px;
        ">
          📋
        </div>

        <div style="
          font-size:18px;
          font-weight:bold;
        ">
          PREALERTADOS
        </div>

        <div
          id="contadorPrealertados"
          style="
            font-size:14px;
            margin-top:5px;
          "
        >
          0 paquetes
        </div>

      </div>

      <div id="listaPrealertados"></div>

    </div>


    <!-- ========================================= -->
    <!-- RECIBIDO EN BODEGA -->
    <!-- ========================================= -->

    <div
      id="columnaBodega"
      style="
        background:#f4f6f8;
        border-radius:18px;
        padding:15px;
        min-height:300px;
        box-sizing:border-box;
      "
    >

      <div style="
        background:#0A84FF;
        color:white;
        padding:16px;
        border-radius:14px;
        text-align:center;
        margin-bottom:15px;
      ">

        <div style="
          font-size:25px;
          margin-bottom:5px;
        ">
          📦
        </div>

        <div style="
          font-size:18px;
          font-weight:bold;
        ">
          RECIBIDO EN BODEGA
        </div>

        <div
          id="contadorBodega"
          style="
            font-size:14px;
            margin-top:5px;
          "
        >
          0 paquetes
        </div>

      </div>

      <div id="listaBodega"></div>

    </div>


    <!-- ========================================= -->
    <!-- LLEGÓ A VENEZUELA -->
    <!-- ========================================= -->

    <div
      id="columnaVenezuela"
      style="
        background:#f4f6f8;
        border-radius:18px;
        padding:15px;
        min-height:300px;
        box-sizing:border-box;
      "
    >

      <div style="
        background:#28a745;
        color:white;
        padding:16px;
        border-radius:14px;
        text-align:center;
        margin-bottom:15px;
      ">

        <div style="
          font-size:25px;
          margin-bottom:5px;
        ">
          🚚
        </div>

        <div style="
          font-size:18px;
          font-weight:bold;
        ">
          LLEGÓ A VENEZUELA
        </div>

        <div
          id="contadorVenezuela"
          style="
            font-size:14px;
            margin-top:5px;
          "
        >
          0 paquetes
        </div>

      </div>

      <div id="listaVenezuela"></div>

    </div>

  `;

  listaAdmin.innerHTML = "";

  listaAdmin.appendChild(
    tablero
  );

  // ============================================
  // RESPONSIVE
  // ============================================

const estiloResponsive =
  document.createElement("style");

estiloResponsive.id =
  "estiloTableroPrealertas";

estiloResponsive.textContent = `

  /* ==========================================
     LAPTOP Y COMPUTADORAS
     3 columnas una al lado de la otra
     ========================================== */

  #tableroPrealertasAdmin {
    grid-template-columns:
      repeat(3, minmax(0, 1fr)) !important;
  }


  /* ==========================================
     TELÉFONO
     Mantener las 3 columnas lado a lado
     ========================================== */

  @media (max-width: 600px) {

    #tableroPrealertasAdmin {
      grid-template-columns:
        repeat(3, minmax(0, 1fr)) !important;

      gap: 6px !important;
    }

    #tableroPrealertasAdmin > div {
      padding: 7px !important;
      min-width: 0 !important;
    }

  }

`;

  
  document.head.appendChild(
    estiloResponsive
  );

}


// ======================================================
// CREAR TARJETA DE PAQUETE
// ======================================================

function crearTarjetaPrealerta(
  id,
  datos,
  cliente
) {

  const tarjeta =
    document.createElement("div");

  tarjeta.id =
    "tarjetaPaquete-" + id;

  tarjeta.className =
    "tarjeta-paquete-admin";

  tarjeta.style.background =
    "#ffffff";

  tarjeta.style.border =
    "1px solid #ddd";

  tarjeta.style.borderRadius =
    "15px";

  tarjeta.style.padding =
    "16px";

  tarjeta.style.marginBottom =
    "15px";

  tarjeta.style.boxShadow =
    "0 4px 12px rgba(0,0,0,.08)";

  tarjeta.style.boxSizing =
    "border-box";

  tarjeta.dataset.id =
    id;

  const nombre =
    cliente
      ? cliente.nombre || "Sin nombre"
      : "Sin nombre";

  const apellido =
    cliente
      ? cliente.apellido || ""
      : "";

  const codigo =
    cliente
      ? cliente.codigo || "Sin código"
      : "Sin código";

  const correo =
    cliente
      ? (
          cliente.correo ||
          cliente.email ||
          "Sin correo"
        )
      : (
          datos.correo ||
          "Sin correo"
        );

  const telefono =
    cliente
      ? cliente.telefono || "Sin teléfono"
      : "Sin teléfono";

  const tracking =
    datos.tracking ||
    "Sin tracking";

  const estado =
    datos.estado ||
    "Prealertado";

const uidCliente =
    datos.uid || (cliente && cliente.uid) || "";

  const conteosCliente =
    conteosPrealertasPorUid[uidCliente] || {
      prealertados: 0,
      bodega: 0,
      venezuela: 0
    };
  
  let fechaHoraPrealerta = "No disponible";

if (datos.fecha) {
  const fechaPrealerta =
    typeof datos.fecha.toDate === "function"
      ? datos.fecha.toDate()
      : new Date(datos.fecha);

  if (!isNaN(fechaPrealerta.getTime())) {
    const dia =
      String(fechaPrealerta.getDate()).padStart(2, "0");

    const mes =
      String(fechaPrealerta.getMonth() + 1).padStart(2, "0");

    const año =
      fechaPrealerta.getFullYear();

    let horas =
      fechaPrealerta.getHours();

    const minutos =
      String(fechaPrealerta.getMinutes()).padStart(2, "0");

    const periodo =
      horas >= 12 ? "PM" : "AM";

    horas = horas % 12;

    if (horas === 0) {
      horas = 12;
    }

    fechaHoraPrealerta =
      `${dia}/${mes}/${año} — ${horas}:${minutos} ${periodo}`;
  }
}
  

  // ======================================================
// FECHAS DE RECEPCIÓN Y LLEGADA A VENEZUELA
// ======================================================

function formatearFechaMovimientoRG(fecha) {

  if (!fecha) {
    return "Pendiente";
  }

  const fechaReal =
    typeof fecha.toDate === "function"
      ? fecha.toDate()
      : new Date(fecha);

  if (isNaN(fechaReal.getTime())) {
    return "No disponible";
  }

  return new Intl.DateTimeFormat("es-CO", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(fechaReal);
}

const fechaHoraRecepcion =
  formatearFechaMovimientoRG(
    datos.fechaRecepcionBodega
  );

const fechaHoraVenezuela =
  formatearFechaMovimientoRG(
    datos.fechaLlegadaVenezuela
  );
  
  tarjeta.innerHTML = `

    <div style="
      border-bottom:1px solid #eee;
      padding-bottom:10px;
      margin-bottom:12px;
    ">

      <div style="
        color:#003366;
        font-size:17px;
        font-weight:bold;
        word-break:break-word;
      ">

        📦 ${tracking}

      </div>

    </div>


    <p style="margin:8px 0;">

      <strong>👤 Cliente:</strong><br>

      ${nombre} ${apellido}

    </p>


    <p style="margin:8px 0;">

      <strong>🆔 Código RG:</strong><br>

      ${codigo}

    </p>


    <p style="margin:8px 0;">

      <strong>📧 Correo:</strong><br>

      <span style="
        word-break:break-word;
      ">
        ${correo}
      </span>

    </p>


    <p style="margin:8px 0;">

      <strong>📱 Teléfono:</strong><br>

      ${telefono}

    </p>

    <p style="margin:8px 0;">

  <strong>📅 Prealerta registrada:</strong><br>

  ${fechaHoraPrealerta}

</p>

<p style="
  margin:8px 0;
  padding:10px;
  background:#eaf5ee;
  border-radius:8px;
">
  <strong>📥 Recibido en bodega:</strong><br>
  ${fechaHoraRecepcion}
</p>

<p style="
  margin:8px 0;
  padding:10px;
  background:#eaf2fa;
  border-radius:8px;
">
  <strong>🇻🇪 Llegada a Venezuela:</strong><br>
  ${fechaHoraVenezuela}
</p>

<div
  id="conteosCliente-${id}"
  style="
    background:#f0f5fa;
    border:1px solid #dce5ee;
    border-radius:10px;
    padding:12px;
    margin:12px 0;
  "
>

  <strong style="
    display:block;
    color:#003366;
    margin-bottom:10px;
  ">
    📊 Paquetes de este cliente
  </strong>

  <div style="
    display:flex;
    justify-content:space-between;
    gap:5px;
    text-align:center;
  ">

    <div style="flex:1;">
      <div style="font-size:19px;font-weight:bold;color:#003366;">
        ${conteosCliente.prealertados}
      </div>
      <div style="font-size:11px;">Prealertados</div>
    </div>

    <div style="flex:1;">
      <div style="font-size:19px;font-weight:bold;color:#0A84FF;">
        ${conteosCliente.bodega}
      </div>
      <div style="font-size:11px;">En bodega</div>
    </div>

    <div style="flex:1;">
      <div style="font-size:19px;font-weight:bold;color:#28a745;">
        ${conteosCliente.venezuela}
      </div>
      <div style="font-size:11px;">En Venezuela</div>
    </div>

  </div>
</div>

    <p style="margin:8px 0;">

      <strong>📋 Estado:</strong><br>

      <span
        id="estadoTexto-${id}"
        style="
          font-weight:bold;
          color:#003366;
        "
      >
        ${estado}
      </span>

    </p>


    <label style="
      display:block;
      margin-top:12px;
      font-weight:bold;
    ">

      🔄 Cambiar estado:

    </label>


    <select
      id="estado-${id}"
      style="
        width:100%;
        box-sizing:border-box;
        padding:11px;
        margin-top:7px;
        border-radius:10px;
        border:1px solid #ccc;
        font-size:15px;
      "
    >

      <option value="Prealertado"
        ${estado === "Prealertado" ? "selected" : ""}>
        Prealertado
      </option>

      <option value="Recibido en bodega"
        ${estado === "Recibido en bodega" ? "selected" : ""}>
        Recibido en bodega
      </option>

      
      <option value="Llegó a Venezuela"
        ${estado === "Llegó a Venezuela" ? "selected" : ""}>
        Llegó a Venezuela
      </option>

     

    </select>

  <button
  type="button"
  id="btnEstado-${id}"
  style="
    width:100%;
    box-sizing:border-box;
    padding:12px;
    margin-top:10px;
    border:0;
    border-radius:10px;
    background:#0056b3;
    color:white;
    font-size:15px;
    font-weight:bold;
    cursor:pointer;
  "
>
  Guardar cambios
</button>


    <button
      type="button"
      id="btnVerEntrega-${id}"
      style="
        width:100%;
        padding:12px;
        margin-top:10px;
        border:0;
        border-radius:10px;
        background:#198754;
        color:white;
        font-size:15px;
        font-weight:bold;
        cursor:pointer;
      "
    >
      📍 Ver datos de entrega
    </button>

    <button
      type="button"
      id="btnEliminar-${id}"
      style="
        width:100%;
        padding:12px;
        margin-top:10px;
        border:0;
        border-radius:10px;
        background:#dc3545;
        color:white;
        font-size:15px;
        font-weight:bold;
        cursor:pointer;
      "
    >
      🗑️ Eliminar prealerta
    </button>

  `;

  const boton =
    tarjeta.querySelector("#btnEstado-" + id);

  if (boton) {
    boton.addEventListener("click", async () => {
      await cambiarEstadoTarjeta(id);
    });
  }

  const botonVerEntrega =
    tarjeta.querySelector("#btnVerEntrega-" + id);

  if (botonVerEntrega) {
    botonVerEntrega.addEventListener("click", async () => {
      const prealerta = datosPrealertas[id];

      if (!prealerta) {
        alert("❌ No se encontraron los datos de esta prealerta.");
        return;
      }

      await verDatosEntrega(prealerta.uid);
    });
  }

  const botonEliminar =
    tarjeta.querySelector("#btnEliminar-" + id);

  if (botonEliminar) {
    botonEliminar.addEventListener("click", async () => {
      await eliminarPrealerta(id);
    });
  }

  return tarjeta;
}


// ======================================================
// VER DATOS DE ENTREGA DEL CLIENTE
// ======================================================

async function verDatosEntrega(uid) {
  try {
    if (!uid) {
      alert("❌ No se encontró el UID del cliente.");
      return;
    }

    const referencia = doc(db, "datosEntrega", uid);
    const resultado = await getDoc(referencia);

    if (!resultado.exists()) {
      alert("📍 Este cliente todavía no tiene datos de entrega guardados.");
      return;
    }

    const datosEntrega = resultado.data();

    const empresa = datosEntrega.empresaEnvio || "No especificada";
    const tipoEntrega = datosEntrega.tipoEntrega || "No especificado";
    const telefono = datosEntrega.telefono || "No especificado";
    const personaRecibe = datosEntrega.personaRecibe || "No especificada";
    const cedulaRecibe = datosEntrega.cedulaRecibe || "No especificada";
    const observaciones = datosEntrega.observaciones || "Ninguna";

    let mensaje =
      "📍 DATOS DE ENTREGA\n\n" +
      "🚚 Empresa de envío: " + empresa + "\n\n" +
      "📦 Tipo de entrega: " + tipoEntrega + "\n\n";

    if (tipoEntrega.toLowerCase() === "domicilio") {
      mensaje +=
        "📍 Estado: " + (datosEntrega.estadoDomicilio || "No especificado") + "\n\n" +
        "🏙️ Ciudad/Municipio: " + (datosEntrega.ciudadDomicilio || "No especificada") + "\n\n" +
        "🏘️ Barrio/Urbanización: " + (datosEntrega.barrioUrbanizacion || "No especificado") + "\n\n" +
        "🛣️ Calle/Avenida: " + (datosEntrega.calleAvenida || "No especificada") + "\n\n" +
        "🏠 Número de casa: " + (datosEntrega.numeroCasa || "No especificado") + "\n\n" +
        "🏠 Dirección: " + (datosEntrega.direccionDomicilio || "No especificada") + "\n\n" +
        "📮 Código postal: " + (datosEntrega.codigoPostal || "No especificado") + "\n\n" +
        "📌 Punto de referencia: " + (datosEntrega.puntoReferencia || "No especificado") + "\n\n";
    } else {
      mensaje +=
        "📍 Estado: " + (datosEntrega.estado || "No especificado") + "\n\n" +
        "🏙️ Ciudad: " + (datosEntrega.ciudad || "No especificada") + "\n\n" +
        "🏢 Oficina: " + (datosEntrega.oficina || "No especificada") + "\n\n" +
        "🏠 Dirección de oficina: " + (datosEntrega.direccionOficina || "No especificada") + "\n\n";
    }

    mensaje +=
      "📱 Teléfono: " + telefono + "\n\n" +
      "👤 Persona que recibe: " + personaRecibe + "\n\n" +
      "🪪 Cédula de quien recibe: " + cedulaRecibe + "\n\n" +
      "📝 Observaciones: " + observaciones;

    alert(mensaje);

  } catch (error) {
    console.error("❌ Error al consultar los datos de entrega:", error);
    alert("❌ No se pudieron consultar los datos de entrega.");
  }
}

   
   
// ======================================================
// OBTENER COLUMNA SEGÚN ESTADO
// ======================================================

function obtenerContenedorEstado(
  estado
) {

  if (
    estado === "Prealertado"
  ) {

    return document.getElementById(
      "listaPrealertados"
    );

  }


if (
    estado === "Recibido en bodega"
  ) {

    return document.getElementById(
      "listaBodega"
    );

  }

  if (
    estado === "Llegó a Venezuela"
  ) {

    return document.getElementById(
      "listaVenezuela"
    );

  }

  return document.getElementById(
    "listaPrealertados"
  );

}


// ======================================================
// PINTAR UNA TARJETA EN SU COLUMNA
// ======================================================

function colocarTarjetaEnColumna(
  id
) {

  const datos =
    datosPrealertas[id];

  if (!datos) {
    return;
  }

  const tarjetaActual =
    document.getElementById(
      "tarjetaPaquete-" + id
    );

  if (tarjetaActual) {
    tarjetaActual.remove();
  }

  const contenedor =
    obtenerContenedorEstado(
      datos.estado ||
      "Prealertado"
    );

  if (!contenedor) {
    return;
  }

  const tarjeta =
    crearTarjetaPrealerta(
      id,
      datos,
      datos.cliente || null
    );

  contenedor.appendChild(
    tarjeta
  );

}



// ======================================================
// ACTUALIZAR CONTADORES DEL TABLERO Y POR CLIENTE
// ======================================================

function actualizarContadoresTablero() {

  // Recalcular primero los paquetes de cada cliente
  recalcularConteosPorCliente();

  let prealertados = 0;
  let bodega = 0;
  let venezuela = 0;

  Object.entries(
    datosPrealertas
  ).forEach(([id, paquete]) => {

    const estado =
      paquete.estado ||
      "Prealertado";

    if (estado === "Prealertado") {

      prealertados++;

    } else if (estado === "Recibido en bodega") {

      bodega++;

    } else if (estado === "Llegó a Venezuela") {

      venezuela++;

    }

    // Actualizar los contadores de este cliente
    const uid =
      paquete.uid ||
      (paquete.cliente && paquete.cliente.uid) ||
      "";

    const conteos =
      conteosPrealertasPorUid[uid];

    const contenedor =
      document.getElementById(
        "conteosCliente-" + id
      );

    if (contenedor && conteos) {

      contenedor.innerHTML = `

        <strong style="
          display:block;
          color:#003366;
          margin-bottom:10px;
        ">
          📊 Paquetes de este cliente
        </strong>

        <div style="
          display:flex;
          justify-content:space-between;
          gap:5px;
          text-align:center;
        ">

          <div style="flex:1;">
            <div style="font-size:19px;font-weight:bold;color:#003366;">
              ${conteos.prealertados}
            </div>
            <div style="font-size:11px;">Prealertados</div>
          </div>

          <div style="flex:1;">
            <div style="font-size:19px;font-weight:bold;color:#0A84FF;">
              ${conteos.bodega}
            </div>
            <div style="font-size:11px;">En bodega</div>
          </div>

          <div style="flex:1;">
            <div style="font-size:19px;font-weight:bold;color:#28a745;">
              ${conteos.venezuela}
            </div>
            <div style="font-size:11px;">En Venezuela</div>
          </div>

        </div>

      `;

    }

  });

  const contadorPrealertados =
    document.getElementById(
      "contadorPrealertados"
    );

  const contadorBodega =
    document.getElementById(
      "contadorBodega"
    );

  const contadorVenezuela =
    document.getElementById(
      "contadorVenezuela"
    );

  if (contadorPrealertados) {

    contadorPrealertados.textContent =
      prealertados +
      (
        prealertados === 1
          ? " paquete"
          : " paquetes"
      );

  }

  if (contadorBodega) {

    contadorBodega.textContent =
      bodega +
      (
        bodega === 1
          ? " paquete"
          : " paquetes"
      );

  }

  if (contadorVenezuela) {

    contadorVenezuela.textContent =
      venezuela +
      (
        venezuela === 1
          ? " paquete"
          : " paquetes"
      );

  }

}

// ======================================================
// ACTUALIZAR SOLO UNA TARJETA
// ======================================================

function actualizarTarjetaPaquete(
  id,
  datos
) {

  datosPrealertas[id] = datos;

  colocarTarjetaEnColumna(
    id
  );

  actualizarContadoresTablero();

}


// ======================================================
// CARGAR PREALERTAS
// ======================================================

async function cargarPrealertas() {

  crearTableroPrealertas();

  try {

    const usuariosSnapshot =
      await getDocs(
        collection(db, "usuarios")
      );

    const usuariosPorUid = {};

    usuariosSnapshot.forEach(
      (documento) => {

        const datos =
          documento.data();

        if (datos.uid) {

          usuariosPorUid[
            datos.uid
          ] = datos;

        }

      }
    );

    const prealertasSnapshot =
      await getDocs(
        collection(db, "prealertas")
      );

    datosPrealertas = {};

    if (
      prealertasSnapshot.empty
    ) {

      actualizarContadoresTablero();

      return;

    }

    prealertasSnapshot.forEach(
      (documento) => {

        const datos =
          documento.data();

        const cliente =
          usuariosPorUid[
            datos.uid
          ] || null;

        datosPrealertas[
          documento.id
        ] = {

          id: documento.id,

          ...datos,

          cliente: cliente

        };

      }
    );

    Object.keys(
      datosPrealertas
    ).forEach((id) => {

      colocarTarjetaEnColumna(
        id
      );

    });

    actualizarContadoresTablero();

    console.log(
      "📦 PREALERTAS CARGADAS:",
      Object.keys(
        datosPrealertas
      ).length
    );

    // ==================================================
    // ESCUCHA EN TIEMPO REAL
    // ==================================================

    if (
      !escuchaPrealertasActiva
    ) {

      escuchaPrealertasActiva =
        true;

      onSnapshot(
        collection(
          db,
          "prealertas"
        ),

        (snapshot) => {

          snapshot.docChanges()
            .forEach((cambio) => {

              const id =
                cambio.doc.id;

              if (
                cambio.type === "removed"
              ) {

                delete datosPrealertas[
                  id
                ];

                const tarjeta =
                  document.getElementById(
                    "tarjetaPaquete-" +
                    id
                  );

                if (tarjeta) {
                  tarjeta.remove();
                }

                return;

              }

              const datos =
                cambio.doc.data();

              const datosAnteriores =
                datosPrealertas[id] || {};

              const cliente =
                datosAnteriores.cliente ||
                null;

              datosPrealertas[id] = {

                id: id,

                ...datos,

                cliente: cliente

              };

              colocarTarjetaEnColumna(
                id
              );

            });

          actualizarContadoresTablero();

        },

        (error) => {

          console.error(
            "ERROR ESCUCHANDO PREALERTAS:",
            error
          );

        }

      );

    }

  } catch (error) {

    console.error(
      "ERROR CARGANDO PREALERTAS:",
      error
    );

    listaAdmin.innerHTML = `

      <p style="color:red;">

        ❌ Error cargando prealertas.

        <br>

        ${error.message}

      </p>

    `;

  }

}

// ======================================================
// ELIMINAR PREALERTA
// ======================================================

async function eliminarPrealerta(id) {

  if (!confirm("¿Seguro que quieres eliminar esta prealerta?")) {
    return;
  }

  try {

    await deleteDoc(
      doc(
        db,
        "prealertas",
        id
      )
    );

    console.log(
      "🗑️ PREALERTA ELIMINADA:",
      id
    );

  } catch (error) {

    console.error(
      "ERROR ELIMINANDO PREALERTA:",
      error
    );

    alert(
      "❌ Error eliminando la prealerta:\n\n" +
      error.message
    );

  }

}

// ======================================================
// CAMBIAR ESTADO DESDE TARJETA
// ======================================================

async function cambiarEstadoTarjeta(
  id
) {

  const selector =
    document.getElementById(
      "estado-" + id
    );

  if (!selector) {

    alert(
      "No se encontró el selector."
    );

    return;

  }

  const estadoNuevo =
    selector.value;

  const paquete =
    datosPrealertas[id];

  if (!paquete) {

    alert(
      "No se encontró la información del paquete."
    );

    return;

  }

  const estadoAnterior =
    paquete.estado ||
    "Prealertado";

  if (
    estadoNuevo === estadoAnterior
  ) {

    alert(
      "El paquete ya tiene ese estado."
    );

    return;

  }

  try {

   const resultadoInventario =
  await cambiarEstadoConInventarioRG(
    id,
    estadoNuevo
  );

// ======================================================
// ENVIAR CORREO AL CLIENTE
// ======================================================

if (
  estadoNuevo === "Recibido en bodega" ||
  estadoNuevo === "Llegó a Venezuela"
) {

  const correoCliente =
    paquete.cliente?.correo ||
    paquete.correo ||
    "";

  const nombreCliente =
    paquete.cliente?.nombre ||
    "Cliente";

  if (correoCliente) {

    try {

      await emailjs.send(
        "service_pvubcrq",
        "template_1r3aqf9",
        {
          to_email: correoCliente,
          email: correoCliente,
          nombre: nombreCliente,
          tracking: paquete.tracking || "",
          estado: estadoNuevo
        }
      );

      console.log(
        "📧 CORREO ENVIADO A:",
        correoCliente
      );

    } catch (errorCorreo) {

      console.error(
        "ERROR ENVIANDO CORREO:",
        errorCorreo
      );

      alert(
        "⚠️ El estado se actualizó correctamente, " +
        "pero no se pudo enviar el correo."
      );

    }

  }

}    
    
    /*
     * NO llamamos cargarPrealertas().
     *
     * Firestore actualizará automáticamente
     * la tarjeta mediante onSnapshot.
     *
     * De esta manera la página NO se recarga
     * y el administrador conserva su posición.
     */

    console.log(
      "✅ ESTADO CAMBIADO:",
      paquete.tracking,
      estadoAnterior,
      "→",
      estadoNuevo
    );

  } catch (error) {

    console.error(
      "ERROR ACTUALIZANDO ESTADO:",
      error
    );

    alert(
      "Error actualizando estado: " +
      error.message
    );

  }

}

// ======================================================
// AUTENTICACIÓN DEL ADMINISTRADOR
// ======================================================

onAuthStateChanged(
  auth,
  async (usuario) => {

    if (!usuario) {

      window.location.href =
        "index.html";

      return;

    }


    if (
      !usuario.email ||
      usuario.email.toLowerCase() !==
        "almeidaedwin81@gmail.com"
    ) {

      alert(
        "No tienes permisos para acceder al panel de administrador."
      );


      window.location.href =
        "cliente.html";

      return;

    }


    console.log(
      "Administrador autorizado."
    );


    crearPanelUsuarios();


    await cargarUsuarios();


    await cargarPrealertas();


    console.log(
      "PANEL ADMINISTRADOR CARGADO CORRECTAMENTE"
    );

  }
);


// ======================================================
// ESCÁNER DE CÓDIGOS DE BARRAS - TRACKING
// ======================================================

let escanerQR = null;
let escaneando = false;


// ======================================================
// ABRIR ESCÁNER
// ======================================================

async function abrirEscaner() {

  const contenedor =
    document.getElementById(
      "scannerContainer"
    );


  const resultado =
    document.getElementById(
      "resultadoEscaneo"
    );


  if (!contenedor) {

    console.error(
      "No existe scannerContainer"
    );

    return;

  }


  contenedor.style.display =
    "block";


  resultado.textContent =
    "📷 Preparando cámara...";


  // ====================================================
  // CERRAR ESCÁNER ANTERIOR
  // ====================================================

  if (escanerQR) {

    try {

      await escanerQR.stop();

      await escanerQR.clear();

    } catch (error) {

      console.log(
        "Escáner anterior cerrado."
      );

    }

  }


  escanerQR =
    new Html5Qrcode(
      "reader"
    );


  escaneando = true;


  try {

    // ==================================================
    // CONFIGURACIÓN PARA CÓDIGOS DE BARRAS
    // ==================================================

    await escanerQR.start(

      {
        facingMode:
          "environment"
      },

      {

        fps: 40,


        qrbox:
          function(
            viewfinderWidth,
            viewfinderHeight
          ) {

            return {

              width:
                Math.floor(
                  viewfinderWidth * 0.90
                ),

              height:
                Math.min(
                  220,
                  Math.floor(
                    viewfinderHeight * 0.35
                  )
                )

            };

          },


        formatsToSupport: [

          Html5QrcodeSupportedFormats.CODE_128,

          Html5QrcodeSupportedFormats.CODE_39,

          Html5QrcodeSupportedFormats.CODE_93,

          Html5QrcodeSupportedFormats.CODABAR,

          Html5QrcodeSupportedFormats.ITF,

          Html5QrcodeSupportedFormats.EAN_13,

          Html5QrcodeSupportedFormats.EAN_8,

          Html5QrcodeSupportedFormats.UPC_A,

          Html5QrcodeSupportedFormats.UPC_E

        ]

      },


      async (codigoEscaneado) => {

        if (!escaneando) {

          return;

        }


        escaneando = false;


        console.log(
          "TRACKING ESCANEADO:",
          codigoEscaneado
        );


        // ==============================================
        // MOSTRAR TRACKING
        // ==============================================

        resultado.textContent =
          "✅ Tracking leído: " +
          codigoEscaneado;


        // ==============================================
        // SONIDO
        // ==============================================

        if (
          typeof reproducirSonido ===
          "function"
        ) {

          await reproducirSonido();

        }


        // ==============================================
        // DETENER CÁMARA
        // ==============================================

        await detenerEscaner();


        // ==============================================
        // MOSTRAR TRACKING
        // ==============================================

        alert(
          "📦 TRACKING ESCANEADO:\n\n" +
          codigoEscaneado
        );


        // ==================================================
        // BUSCAR TRACKING EN FIRESTORE
        // ==================================================

        try {

          resultado.textContent =
            "🔎 Buscando paquete...";


          const consultaTracking =
            query(
              collection(
                db,
                "prealertas"
              ),

              where(
                "tracking",
                "==",
                codigoEscaneado
              )
            );


          const snapshotTracking =
            await getDocs(
              consultaTracking
            );


          if (
            snapshotTracking.empty
          ) {

            resultado.innerHTML =
              "❌ No se encontró ningún paquete con el tracking:<br><br>" +

              "<strong>" +

              codigoEscaneado +

              "</strong>";


            alert(
              "❌ PAQUETE NO ENCONTRADO\n\n" +

              "Tracking: " +

              codigoEscaneado
            );


            return;

          }


          const documento =
            snapshotTracking.docs[0];


          const paquete =
            documento.data();


          // ==================================================
          // BUSCAR CLIENTE
          // ==================================================

          let nombreCliente =
            "No disponible";


          let codigoCliente =
            "No disponible";


          let correoCliente =
            paquete.correo ||
            "No disponible";


          if (paquete.uid) {

            const consultaCliente =
              query(

                collection(
                  db,
                  "usuarios"
                ),

                where(
                  "uid",
                  "==",
                  paquete.uid
                )

              );


            const snapshotCliente =
              await getDocs(
                consultaCliente
              );


            if (
              !snapshotCliente.empty
            ) {

              const datosCliente =
                snapshotCliente
                  .docs[0]
                  .data();


              nombreCliente =
                datosCliente.nombre ||
                "No disponible";


              codigoCliente =
                datosCliente.codigo ||
                "No disponible";


              correoCliente =
                datosCliente.correo ||
                paquete.correo ||
                "No disponible";

            }

          }


          console.log(
            "📦 PAQUETE ENCONTRADO:",
            paquete
          );


          // ==================================================
          // MOSTRAR INFORMACIÓN DEL PAQUETE
          // ==================================================

          resultado.innerHTML = `

            <div style="
              background:#f8faff;
              padding:20px;
              border-radius:15px;
              border:2px solid #003366;
            ">

              <h3 style="
                color:#003366;
              ">
                📦 Paquete encontrado
              </h3>


              <p>

                <strong>
                  📦 Tracking:
                </strong>

                <br>

                ${
                  paquete.tracking ||
                  codigoEscaneado
                }

              </p>


              <p>

                <strong>
                  👤 Cliente:
                </strong>

                <br>

                ${nombreCliente}

              </p>


              <p>

                <strong>
                  🆔 Código del cliente:
                </strong>

                <br>

                ${codigoCliente}

              </p>


              <p>

                <strong>
                  📧 Correo:
                </strong>

                <br>

                ${correoCliente}

              </p>


              <p>

                <strong>
                  📋 Estado actual:
                </strong>

                <br>

                ${
                  paquete.estado ||
                  "Prealertado"
                }

              </p>


              <label>

                <strong>
                  🔄 Cambiar estado:
                </strong>

              </label>


              <select
                id="estadoEscaneado-${documento.id}"
                style="
                  width:100%;
                  padding:12px;
                  margin-top:8px;
                  border-radius:10px;
                  border:1px solid #ccc;
                  font-size:16px;
                "
              >

                <option
                  value="Prealertado"
                  ${
                    paquete.estado ===
                    "Prealertado"
                      ? "selected"
                      : ""
                  }
                >
                  Prealertado
                </option>


                <option
                  value="Recibido en bodega"
                  ${
                    paquete.estado ===
                    "Recibido en bodega"
                      ? "selected"
                      : ""
                  }
                >
                  Recibido en bodega
                </option>


                <option
                  value="Llegó a Venezuela"
                  ${
                    paquete.estado ===
                    "Llegó a Venezuela"
                      ? "selected"
                      : ""
                  }
                >
                  Llegó a Venezuela
                </option>

              </select>


              <button
                type="button"
                id="btnGuardarEstadoEscaneado"
                style="
                  width:100%;
                  padding:14px;
                  margin-top:15px;
                  border:0;
                  border-radius:10px;
                  background:#003366;
                  color:white;
                  font-size:16px;
                  font-weight:bold;
                  cursor:pointer;
                "
              >

                💾 Guardar cambio

              </button>

            </div>

          `;



          

          // ==================================================
          // BOTÓN GUARDAR ESTADO DEL ESCÁNER
          // ==================================================

          document
            .getElementById(
              "btnGuardarEstadoEscaneado"
            )
            .addEventListener(
              "click",
              async () => {

                const selector =
                  document.getElementById(
                    "estadoEscaneado-" +
                    documento.id
                  );


                if (!selector) {

                  alert(
                    "No se encontró el selector de estado."
                  );

                  return;

                }


                const nuevoEstado =
                  selector.value;

                // ==================================================
// VALIDAR QUE EL ESTADO SEA DIFERENTE
// ==================================================

const estadoActual =
  paquete.estado || "Prealertado";

if (nuevoEstado === estadoActual) {

  alert(
    "⚠️ Este paquete ya tiene ese estado."
  );

  return;

}

                
                try {

                

              
                 // ==================================================

                // GUARDAR ESTADO Y ACTUALIZAR INVENTARIO RG
              // ==================================================

                const resultadoInventario =
               await cambiarEstadoConInventarioRG(
               documento.id,
               nuevoEstado
               );

               // ==================================================
// ALERTA DE VOZ - DEVOLUCIÓN A BODEGA
// ESCÁNER DE CÁMARA
// ==================================================

if (
  nuevoEstado === "Recibido en bodega" &&
  resultadoInventario.tipo === "devolucion"
) {

  const mensajeCaja =
    resultadoInventario.cajaCreada
      ? " Se creó una caja nueva, la número " +
        resultadoInventario.cajaNumero + "."
      : " Asignado nuevamente a la caja número " +
        resultadoInventario.cajaNumero + ".";

  anunciarAlertaEscaneoRG(
    "Devolución de paquete de " +
    resultadoInventario.cliente +
    ". Tracking " +
    resultadoInventario.tracking +
    ". El paquete regresó al inventario." +
    mensajeCaja +
    " Ahora tiene " +
    resultadoInventario.paquetesCliente +
    " paquetes almacenados."
  );

}


                  
                  
                  // ==================================================
                  // ACTUALIZAR DATOS LOCALES
                  // ==================================================

                  if (
                    datosPrealertas[
                      documento.id
                    ]
                  ) {

                    datosPrealertas[
                      documento.id
                    ].estado =
                      nuevoEstado;

                  }


                 // ==================================================
                  // ENVIAR CORREO AL CLIENTE
                  // ==================================================

                  if (

                    nuevoEstado ===
                      "Recibido en bodega"

                    ||

                    nuevoEstado ===
                      "Llegó a Venezuela"

                  ) {

                    try {

                      await emailjs.send(

                        "service_pvubcrq",

                        "template_1r3aqf9",

                        {

                          to_email:
                            correoCliente,

                          email:
                            correoCliente,

                          nombre:
                            nombreCliente,

                          tracking:
                            paquete.tracking ||
                            codigoEscaneado,

                          estado:
                            nuevoEstado

                        }

                      );


                      console.log(
                        "📧 CORREO ENVIADO A:",
                        correoCliente
                      );


                    } catch (
                      errorCorreo
                    ) {

                      console.error(
                        "❌ ERROR ENVIANDO CORREO:",
                        errorCorreo
                      );


                      alert(

                        "⚠️ El estado se actualizó correctamente,\n" +

                        "pero no se pudo enviar el correo al cliente.\n\n" +

                        (

                          errorCorreo.text ||

                          errorCorreo.message ||

                          "Error desconocido"

                        )

                      );

                    }

                  }

                  

                  // ==================================================
                  // MOVER TARJETA INMEDIATAMENTE
                  // ==================================================

                  if (
                    datosPrealertas[
                      documento.id
                    ]
                  ) {

                    colocarTarjetaEnColumna(
                      documento.id
                    );

                    actualizarContadoresTablero();

                  }


                  // ==================================================
                  // AVISO DE ACTUALIZACIÓN
                  // ==================================================

                  alert(

                    "✅ ESTADO ACTUALIZADO\n\n" +

                    "Tracking: " +

                    (
                      paquete.tracking ||
                      codigoEscaneado
                    ) +

                    "\n\nNuevo estado: " +

                    nuevoEstado

                  );


                  // ==================================================
                  // MOSTRAR RESULTADO DEL ESCANEO
                  // ==================================================

                  resultado.innerHTML = `

                    <div style="
                      background:#f0fff4;
                      padding:20px;
                      border-radius:15px;
                      border:2px solid #28a745;
                      text-align:center;
                    ">

                      <h3>
                        ✅ Estado actualizado
                      </h3>


                      <p>

                        <strong>
                          Tracking:
                        </strong>

                        <br>

                        ${
                          paquete.tracking ||
                          codigoEscaneado
                        }

                      </p>


                      <p>

                        <strong>
                          Nuevo estado:
                        </strong>

                        <br>

                        ${nuevoEstado}

                      </p>

                    </div>

                  `;


                } catch (
                  error
                ) {

                  console.error(
                    "ERROR ACTUALIZANDO ESTADO:",
                    error
                  );


                  alert(

                    "❌ ERROR ACTUALIZANDO ESTADO\n\n" +

                    error.message

                  );

                }

              }

            );


        } catch (
          error
        ) {

          console.error(
            "ERROR BUSCANDO TRACKING:",
            error
          );


          resultado.innerHTML =
            "❌ Error buscando el paquete.<br><br>" +

            error.message;


          alert(

            "❌ ERROR BUSCANDO PAQUETE\n\n" +

            error.message

          );

        }

      },


      (errorMessage) => {

        /*
         * No mostramos errores mientras busca.
         *
         * Es normal que aparezcan mientras
         * la cámara está activa.
         */

      }

    );


    resultado.textContent =
      "📷 Apunta la cámara al código de barras del paquete.";


  } catch (
    error
  ) {

    console.error(
      "ERROR ABRIENDO CÁMARA:",
      error
    );


    resultado.innerHTML =
      "❌ No se pudo abrir la cámara.<br><br>" +

      error.message;


    escaneando =
      false;

  }

}


// ======================================================
// CERRAR ESCÁNER
// ======================================================

async function detenerEscaner() {

  escaneando =
    false;


  if (escanerQR) {

    try {

      await escanerQR.stop();


      await escanerQR.clear();


    } catch (
      error
    ) {

      console.log(
        "Error cerrando escáner:",
        error
      );

    }

  }


  const contenedor =
    document.getElementById(
      "scannerContainer"
    );


  if (contenedor) {

    contenedor.style.display =
      "block";

  }

}


// ======================================================
// BOTÓN ESCANEAR
// ======================================================

const btnEscanear =
  document.getElementById(
    "btnEscanear"
  );


if (btnEscanear) {

  btnEscanear.addEventListener(
    "click",
    abrirEscaner
  );

}


// ======================================================
// BOTÓN CERRAR ESCÁNER
// ======================================================

const btnCerrarScanner =
  document.getElementById(
    "btnCerrarScanner"
  );

if (btnCerrarScanner) {

  btnCerrarScanner.addEventListener(
    "click",
    async () => {

      await detenerEscaner();

      const contenedor =
        document.getElementById(
          "scannerContainer"
        );

      if (contenedor) {
        contenedor.style.display = "none";
      }

    }
  );

}

// ======================================================
// BOTÓN BUSCAR PRINCIPAL
// ======================================================

const btnBuscarPrincipal =
  document.getElementById("btnBuscar");

if (btnBuscarPrincipal) {

  btnBuscarPrincipal.addEventListener(
    "click",
    buscarPrincipal
  );

}

// ======================================================
// ESCÁNER USB - RÁPIDO GLOBAL
// BLOQUE 1: ACTIVACIÓN Y CAPTURA DEL ESCÁNER
// ======================================================

const scannerUSBInputRG = document.getElementById(
  "scannerUSBInput"
);

const btnActivarScannerUSBRG = document.getElementById(
  "btnActivarScannerUSB"
);

const btnActivarScannerUSBDevolucionRG =
  document.getElementById(
    "btnActivarScannerUSBDevolucion"
  );

let modoDevolucionUSB_RG = false;

const resultadoEscaneoUSBRG = document.getElementById(
  "resultadoEscaneoUSB"
);

let procesandoEscaneoUSBRG = false;
let ultimoTrackingEscaneoUSBRG = "";
let ultimoTiempoEscaneoUSBRG = 0;

if (
  scannerUSBInputRG &&
  btnActivarScannerUSBRG
) {


btnActivarScannerUSBRG.addEventListener(
  "click",
  () => {

    modoDevolucionUSB_RG = false;

    scannerUSBInputRG.focus();

    resultadoEscaneoUSBRG.textContent =
      "🟢 Escáner USB normal activado. Listo para escanear.";

  }
);
  
btnActivarScannerUSBDevolucionRG.addEventListener(
  "click",
  () => {

    modoDevolucionUSB_RG = true;

    scannerUSBInputRG.focus();

    resultadoEscaneoUSBRG.textContent =
      "🔵 MODO DEVOLUCIÓN ACTIVADO. Escanea el paquete que regresará a bodega.";

    anunciarAlertaEscaneoRG(
      "Modo devolución activado. Escanee el paquete."
    );

  }
);
  
  scannerUSBInputRG.addEventListener(
    "keydown",
    async (event) => {

      if (event.key !== "Enter") {
        return;
      }

      event.preventDefault();

      const codigoUSB = scannerUSBInputRG.value.trim();

      if (!codigoUSB) {
        return;
      }

      scannerUSBInputRG.value = "";

      await procesarEscaneoUSB(codigoUSB);

    }
  );

}

// ======================================================
// FIN DEL BLOQUE 1 DEL ESCÁNER USB
// ======================================================


// ======================================================
// ESCÁNER USB - BLOQUE 2
// PROCESAR TRACKING Y CAMBIAR ESTADO
// ======================================================

function anunciarAlertaEscaneoRG(frase) {

  if (!("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();

  const anuncio =
    new SpeechSynthesisUtterance(frase);

  anuncio.lang = "es-ES";
  anuncio.volume = 1;
  anuncio.rate = 0.9;
  anuncio.pitch = 1;

  window.speechSynthesis.speak(anuncio);

}


async function procesarEscaneoUSB(codigoUSB) {

  if (procesandoEscaneoUSBRG) {
    return;
  }

  const ahora = Date.now();

  if (
    codigoUSB === ultimoTrackingEscaneoUSBRG &&
    ahora - ultimoTiempoEscaneoUSBRG < 2500
  ) {
    return;
  }

  procesandoEscaneoUSBRG = true;
  ultimoTrackingEscaneoUSBRG = codigoUSB;
  ultimoTiempoEscaneoUSBRG = ahora;

  try {

    resultadoEscaneoUSBRG.textContent =
      "🔎 Buscando paquete: " + codigoUSB;

    const paqueteEncontrado =
      Object.entries(datosPrealertas).find(
        ([id, paquete]) => {

          return (
            normalizarTexto(paquete.tracking) ===
            normalizarTexto(codigoUSB)
          );

        }
      );

    if (!paqueteEncontrado) {

anunciarAlertaEscaneoRG("¡No encontrado!");
      
      resultadoEscaneoUSBRG.textContent =
        "❌ Tracking no encontrado: " + codigoUSB;

      return;

    }

    const [id, paquete] = paqueteEncontrado;
   
    const referencia = doc(db, "prealertas", id);
    
    const estadoAnterior =
      paquete.estado || "Prealertado";


    let nuevoEstado = "";

if (modoDevolucionUSB_RG) {

  // MODO EXCLUSIVO DE DEVOLUCIÓN

  if (estadoAnterior !== "Llegó a Venezuela") {

    resultadoEscaneoUSBRG.textContent =
      "⚠️ Este paquete no está en estado Llegó a Venezuela. No se puede devolver.";

    anunciarAlertaEscaneoRG(
      "No se puede realizar la devolución. El paquete no ha llegado a Venezuela."
    );

    return;

  }

  nuevoEstado = "Recibido en bodega";

} else {

  // FUNCIONAMIENTO NORMAL DEL ESCÁNER USB

  if (estadoAnterior === "Prealertado") {

    nuevoEstado = "Recibido en bodega";

  } else if (
    estadoAnterior === "Recibido en bodega"
  ) {

    nuevoEstado = "Llegó a Venezuela";

  } else if (
    estadoAnterior === "Llegó a Venezuela"
  ) {

    resultadoEscaneoUSBRG.textContent =
      "⚠️ Este paquete ya llegó a Venezuela.";

    return;

  } else {

    resultadoEscaneoUSBRG.textContent =
      "❌ Estado anterior no reconocido.";

    return;

  }

}

    
    const resultadoInventario =
  await cambiarEstadoConInventarioRG(
    id,
    nuevoEstado
  );
    

   // ALERTA DE VOZ SEGÚN EL NUEVO ESTADO

if (nuevoEstado === "Recibido en bodega") {

  if (resultadoInventario.tipo === "devolucion") {

    const mensajeCaja =
      resultadoInventario.cajaCreada
        ? " Se creó una caja nueva, la número " +
          resultadoInventario.cajaNumero + "."
        : " Asignado nuevamente a la caja número " +
          resultadoInventario.cajaNumero + ".";

    anunciarAlertaEscaneoRG(
      "Devolución de paquete de " +
      resultadoInventario.cliente +
      ". Tracking " +
      resultadoInventario.tracking +
      ". El paquete regresó al inventario." +
      mensajeCaja +
      " Ahora tiene " +
      resultadoInventario.paquetesCliente +
      " paquetes almacenados."
    );

  } else {

    anunciarAlertaEscaneoRG(
      "Paquete de " +
      resultadoInventario.cliente +
      " recibido en bodega. Tiene " +
      resultadoInventario.paquetesCliente +
      " paquetes almacenados. Asignado a la caja número " +
      resultadoInventario.cajaNumero
    );

  }

} else if (nuevoEstado === "Llegó a Venezuela") {

  const mensajeCliente =
    resultadoInventario.paquetesCliente === 0
      ? resultadoInventario.cliente +
        " ya no tiene paquetes almacenados."
      : resultadoInventario.cliente +
        " tiene " +
        resultadoInventario.paquetesCliente +
        " paquetes almacenados.";

  anunciarAlertaEscaneoRG(
    "Paquete de " +
    resultadoInventario.cliente +
    ". Llegó a Venezuela. Retirado de la caja número " +
    resultadoInventario.cajaNumero +
    ". " +
    mensajeCliente
  );

}
    
    
    // Actualizar datos locales y tablero.

    datosPrealertas[id].estado = nuevoEstado;

    colocarTarjetaEnColumna(id);

    actualizarContadoresTablero();

    resultadoEscaneoUSBRG.textContent =
      "✅ " + codigoUSB + " → " + nuevoEstado;

    console.log(
      "✅ ESCÁNER USB:",
      codigoUSB,
      estadoAnterior,
      "→",
      nuevoEstado
    );

    // Enviar correo al cliente.

    const correoCliente =
      paquete.cliente?.correo ||
      paquete.correo ||
      "";

    const nombreCliente =
      paquete.cliente?.nombre ||
      "Cliente";

    if (correoCliente) {

      try {

        await emailjs.send(
          "service_pvubcrq",
          "template_1r3aqf9",
          {
            to_email: correoCliente,
            email: correoCliente,
            nombre: nombreCliente,
            tracking: paquete.tracking || codigoUSB,
            estado: nuevoEstado
          }
        );

        console.log(
          "📧 CORREO ENVIADO A:",
          correoCliente
        );

      } catch (errorCorreo) {

        console.error(
          "❌ ERROR ENVIANDO CORREO:",
          errorCorreo
        );

        resultadoEscaneoUSBRG.textContent =
          "⚠️ Estado actualizado, pero falló el correo.";

      }

    }

  } catch (error) {

    console.error(
      "ERROR EN ESCÁNER USB:",
      error
    );

    resultadoEscaneoUSBRG.textContent =
      "❌ Error: " + error.message;

  } finally {

    procesandoEscaneoUSBRG = false;

  }

}

// ======================================================
// FIN DEL BLOQUE 2 DEL ESCÁNER USB
// ======================================================



// ======================================================
// FIN DE ADMIN.JS
// ======================================================

console.log(
  "✅ ADMIN.JS COMPLETO CARGADO"
);






