/* ============================================================
   app.js
   Pantallas y botones de la aplicación.
   Usa las funciones de datos.js y plantillas.js
   ============================================================ */

var pantallaActual = 'pantallaInicio';
var pantallaAntesDeHerramientas = 'pantallaInicio';
var idFamiliaActual = null;
var idProductoActual = null;
var medidaActual = null;   // texto de la medida que se está contando, ej. "10 cm"
var modoEdicion = false;   // true = se ven los botones para quitar colores
var modoEncargado = false; // false = modo sencillo (el que se abre siempre)


$(document).ready(function () {
    cargarDatos();
    pedirAlmacenamientoPermanente();
    prepararEventos();
    prepararEventosAyudas();
    prepararEventosRevision();
    prepararEventosImportar();
    prepararBotonAtrasTablet();
    mostrarInicio();
    registrarFuncionamientoSinConexion();
});


/* ============================================================
   MODO SENCILLO / MODO ENCARGADO
   ============================================================ */

function entrarModoEncargado() {
    var codigo = prompt('Código del encargado:');
    if (codigo === null) {
        return;
    }
    if (!comprobarCodigo(codigo.trim())) {
        alert('Código incorrecto.');
        return;
    }
    modoEncargado = true;
    $('body').removeClass('modo-sencillo').addClass('modo-encargado');
    repintarPantallaActual();
    avisarSiFaltaCopia();
}

// Si hace una semana o más que no se hace copia, lo avisamos
function avisarSiFaltaCopia() {
    if (datos.articulos.length === 0) {
        return;
    }
    var dias = diasDesdeUltimaCopia();
    var texto = '';
    if (dias === null) {
        texto = 'Todavía no has hecho ninguna copia de seguridad.';
    } else if (dias >= 7) {
        texto = 'Hace ' + dias + ' días que no haces una copia de seguridad.';
    } else {
        return;
    }
    mostrarAviso('Copia de seguridad', texto + ' Los datos solo están en este aparato.',
        'Descargar copia ahora', descargarCopiaSeguridad, 'Más tarde');
}

function salirModoEncargado() {
    modoEncargado = false;
    modoEdicion = false;
    $('body').removeClass('modo-encargado').addClass('modo-sencillo');

    if (esPantallaDeEncargado(pantallaActual)) {
        mostrarInicio();
    } else {
        repintarPantallaActual();
    }
}

// Pantallas que solo se ven en modo encargado
function esPantallaDeEncargado(idPantalla) {
    return idPantalla === 'pantallaHerramientas' ||
           idPantalla === 'pantallaPanel' ||
           idPantalla === 'pantallaDiferencias';
}

// Vuelve a dibujar la pantalla en la que estamos
function repintarPantallaActual() {
    if (pantallaActual === 'pantallaColores') {
        mostrarColores(idProductoActual, medidaActual);
    } else if (pantallaActual === 'pantallaProducto') {
        mostrarProducto(idProductoActual);
    } else if (pantallaActual === 'pantallaFamilia') {
        mostrarFamilia(idFamiliaActual);
    } else if (pantallaActual === 'pantallaInicio') {
        mostrarInicio();
    }
}


/* ============================================================
   BOTÓN "ATRÁS" DE LA TABLET (el de Android)
   Sin esto, con la app instalada, ese botón cierra la app.
   Truco: dejamos siempre una "página" de más en el historial
   del navegador. Al pulsar atrás, el navegador la quita, nosotros
   vamos a la pantalla anterior y la volvemos a poner.
   ============================================================ */

function prepararBotonAtrasTablet() {
    history.pushState({ app: 'inventario' }, '');

    window.addEventListener('popstate', function () {
        // Si hay una ventana abierta, el botón atrás la cierra
        if ($('#tecladoNumerico').hasClass('visible')) {
            cerrarTeclado();
        } else if ($('#ventanaAviso').hasClass('visible')) {
            cerrarAviso();
        } else if ($('#ventanaArticulo').hasClass('visible')) {
            cerrarVentanaArticulo();
        } else if (pantallaActual !== 'pantallaInicio') {
            volverAtras();
        }
        // En la pantalla de inicio no hace nada: así no se cierra sin querer
        history.pushState({ app: 'inventario' }, '');
    });
}


/* ============================================================
   FUNCIONAR SIN INTERNET (cuando está instalada en la tablet)
   Solo funciona si la app se abre desde una dirección https://
   ============================================================ */

function registrarFuncionamientoSinConexion() {
    // Solo funciona en direcciones "seguras" (https://, como GitHub Pages)
    if ('serviceWorker' in navigator && window.isSecureContext) {
        navigator.serviceWorker.register('sin-conexion.js');
    }
}


/* ============================================================
   CAMBIO DE PANTALLA
   ============================================================ */

/* ============================================================
   TAMAÑO DE LETRA
   Pone en el <body> la clase "letra-grande" o "letra-muy-grande"
   (ver estilos.css). "normal" no lleva clase.
   ============================================================ */

function aplicarTamanoLetra() {
    var tamano = obtenerTamanoLetra();
    $('body').removeClass('letra-grande letra-muy-grande');
    if (tamano !== 'normal') {
        $('body').addClass('letra-' + tamano);
    }
    // Marcar el botón elegido en Herramientas
    $('.boton-tamano').removeClass('boton-principal');
    $('.boton-tamano[data-tamano="' + tamano + '"]').addClass('boton-principal');
}

function cambiarPantalla(idPantalla, titulo) {
    aplicarTamanoLetra();
    $('.pantalla').hide();
    $('#' + idPantalla).show();
    $('#tituloPantalla').text(titulo);
    pantallaActual = idPantalla;

    // En la pantalla de inicio no hacen falta Volver ni la barra de abajo
    $('#barraInferior').toggle(idPantalla !== 'pantallaInicio');
    if (idPantalla === 'pantallaInicio') {
        $('#botonVolver').css('visibility', 'hidden');
    } else {
        $('#botonVolver').css('visibility', 'visible');
    }

    // Mientras se cuenta, la pantalla no se apaga
    if (idPantalla === 'pantallaColores') {
        mantenerPantallaEncendida();
    } else {
        dejarApagarPantalla();
    }

    pintarMigas();
    window.scrollTo(0, 0);
}

function volverAtras() {
    if (pantallaActual === 'pantallaColores') {
        volverDesdeColores();
    } else if (pantallaActual === 'pantallaProducto') {
        mostrarFamilia(idFamiliaActual);
    } else if (pantallaActual === 'pantallaFamilia') {
        mostrarInicio();
    } else if (pantallaActual === 'pantallaPanel' || pantallaActual === 'pantallaDiferencias') {
        mostrarHerramientas();
    } else if (pantallaActual === 'pantallaHerramientas') {
        if (pantallaAntesDeHerramientas === 'pantallaColores') {
            mostrarColores(idProductoActual, medidaActual);
        } else if (pantallaAntesDeHerramientas === 'pantallaProducto') {
            mostrarProducto(idProductoActual);
        } else if (pantallaAntesDeHerramientas === 'pantallaFamilia') {
            mostrarFamilia(idFamiliaActual);
        } else {
            mostrarInicio();
        }
    }
}

// Si el producto no tiene medidas, desde los colores se vuelve a la familia
function volverDesdeColores() {
    if (productoSinMedidas(idProductoActual)) {
        mostrarFamilia(idFamiliaActual);
    } else {
        mostrarProducto(idProductoActual);
    }
}

// Pinta la ruta "Inicio › Familia › Tipo › Medida"
function pintarMigas() {
    var html = '<a href="#" class="miga" data-destino="inicio">Inicio</a>';
    var dentroDeFamilia = pantallaActual === 'pantallaFamilia' ||
                          pantallaActual === 'pantallaProducto' ||
                          pantallaActual === 'pantallaColores';

    if (dentroDeFamilia) {
        var familia = buscarFamilia(idFamiliaActual);
        html += ' &rsaquo; <a href="#" class="miga" data-destino="familia">' + escaparHtml(familia.nombre) + '</a>';
    }
    if (pantallaActual === 'pantallaProducto') {
        var producto = buscarProducto(idProductoActual);
        html += ' &rsaquo; <span>' + escaparHtml(producto.nombre) + '</span>';
    }
    if (pantallaActual === 'pantallaColores') {
        var productoColores = buscarProducto(idProductoActual);
        html += ' &rsaquo; <a href="#" class="miga" data-destino="producto">' + escaparHtml(productoColores.nombre) + '</a>';
        if (medidaActual !== '') {
            html += ' &rsaquo; <span>' + escaparHtml(medidaActual) + '</span>';
        }
    }
    if (pantallaActual === 'pantallaHerramientas') {
        html += ' &rsaquo; <span>Herramientas</span>';
    }
    if (pantallaActual === 'pantallaPanel') {
        html += ' &rsaquo; Herramientas &rsaquo; <span>Panel de progreso</span>';
    }
    if (pantallaActual === 'pantallaDiferencias') {
        html += ' &rsaquo; Herramientas &rsaquo; <span>Revisar diferencias</span>';
    }

    $('#migas').html(html);
}

// Texto "12 / 30 contados" con su barra
function htmlProgreso(progreso) {
    var porcentaje = 0;
    if (progreso.total > 0) {
        porcentaje = Math.round(progreso.contados * 100 / progreso.total);
    }
    var faltan = progreso.total - progreso.contados;
    var texto = '';
    if (progreso.total === 0) {
        texto = 'Vacío';
    } else if (faltan === 0) {
        texto = '&#10003; Todo contado';
    } else if (faltan === 1) {
        texto = 'Falta 1 por contar';
    } else {
        texto = 'Faltan ' + faltan + ' por contar';
    }

    var claseTexto = 'progreso-texto';
    if (progreso.total > 0 && faltan === 0) {
        claseTexto = 'progreso-texto progreso-completo';
    }

    var html = '';
    html += '<div class="' + claseTexto + '">' + texto + '</div>';
    html += '<div class="barra"><div class="barra-relleno" style="width:' + porcentaje + '%"></div></div>';
    return html;
}


/* ============================================================
   PANTALLA 1: FAMILIAS
   ============================================================ */

function mostrarInicio() {
    idFamiliaActual = null;
    idProductoActual = null;
    pintarFamilias();
    cambiarPantalla('pantallaInicio', 'Inventario');
}

function pintarFamilias() {
    var html = '';

    if (datos.familias.length === 0) {
        html = '<p class="vacio">Todavía no hay nada preparado. El encargado tiene que crear las familias.</p>';
    }

    for (var i = 0; i < datos.familias.length; i++) {
        var familia = datos.familias[i];
        var numeroProductos = obtenerProductosDeFamilia(familia.id).length;
        var progreso = calcularProgreso(obtenerArticulosDeFamilia(familia.id));

        html += '<button type="button" class="tarjeta tarjeta-familia" data-id="' + familia.id + '">';
        html += '<span class="tarjeta-nombre">' + escaparHtml(familia.nombre) + '</span>';
        html += '<span class="tarjeta-detalle">' + numeroProductos + ' productos</span>';
        html += htmlProgreso(progreso);
        html += htmlMarcaRecontar(obtenerArticulosDeFamilia(familia.id));
        html += '</button>';
    }

    $('#listaFamilias').html(html);
}


/* ============================================================
   PANTALLA 2: PRODUCTOS DE UNA FAMILIA
   ============================================================ */

function mostrarFamilia(idFamilia) {
    idFamiliaActual = idFamilia;
    idProductoActual = null;
    pintarProductos();
    pintarCodigosColor();
    cambiarPantalla('pantallaFamilia', buscarFamilia(idFamilia).nombre);
}

// Lista de códigos de color de la familia (solo se ve en modo encargado)
function pintarCodigosColor() {
    var codigos = obtenerCodigosColor(idFamiliaActual);
    var html = '';

    if (codigos.length === 0) {
        html = '<p class="ayuda">Todavía no hay códigos en esta familia.</p>';
    }
    for (var i = 0; i < codigos.length; i++) {
        html += '<div class="fila-codigo">';
        html += htmlMuestraColor(codigos[i].nombre);
        html += '<span class="texto-codigo"><strong>' + escaparHtml(codigos[i].codigo) + '</strong> = ' + escaparHtml(codigos[i].nombre) + '</span>';
        html += '<button type="button" class="boton boton-peligro boton-quitar-codigo" data-codigo="' + escaparHtml(codigos[i].codigo) + '">Quitar</button>';
        html += '</div>';
    }
    $('#listaCodigosColor').html(html);
}

function pintarProductos() {
    var productos = obtenerProductosDeFamilia(idFamiliaActual);
    var html = '';

    if (productos.length === 0) {
        html = '<p class="vacio">Esta familia todavía no tiene tipos.</p>';
    }

    for (var i = 0; i < productos.length; i++) {
        var producto = productos[i];
        var progreso = calcularProgreso(obtenerArticulosDeProducto(producto.id));

        html += '<button type="button" class="tarjeta tarjeta-producto" data-id="' + producto.id + '">';
        html += '<span class="tarjeta-nombre">' + escaparHtml(producto.nombre) + '</span>';
        html += htmlProgreso(progreso);
        html += htmlMarcaRecontar(obtenerArticulosDeProducto(producto.id));
        html += '</button>';
    }

    $('#listaProductos').html(html);
}


/* ============================================================
   PANTALLA 3: MEDIDAS DE UN PRODUCTO (botones)
   ============================================================ */

// true si el producto solo tiene artículos "sin medida"
function productoSinMedidas(idProducto) {
    var medidas = obtenerMedidasDeProducto(idProducto);
    return medidas.length === 1 && medidas[0] === '';
}

function mostrarProducto(idProducto) {
    idProductoActual = idProducto;
    idFamiliaActual = buscarProducto(idProducto).idFamilia;

    // Si no tiene medidas (por ejemplo, solo colores) vamos directos a contar
    if (productoSinMedidas(idProducto)) {
        mostrarColores(idProducto, '');
        return;
    }

    pintarMedidas();
    cambiarPantalla('pantallaProducto', buscarProducto(idProducto).nombre);
}

function pintarMedidas() {
    var medidas = obtenerMedidasDeProducto(idProductoActual);
    var html = '';

    if (medidas.length === 0) {
        html = '<p class="vacio">Este tipo todavía no tiene medidas ni colores.</p>';
    }

    for (var i = 0; i < medidas.length; i++) {
        var articulos = obtenerArticulosDeMedida(idProductoActual, medidas[i]);
        var progreso = calcularProgreso(articulos);
        var nombreMedida = medidas[i];
        if (nombreMedida === '') {
            nombreMedida = 'Sin medida';
        }

        // La posición en la lista nos dice qué medida es al pulsar
        html += '<button type="button" class="tarjeta tarjeta-medida" data-posicion="' + i + '">';
        html += '<span class="tarjeta-nombre">' + escaparHtml(nombreMedida) + '</span>';
        html += '<span class="tarjeta-detalle">' + articulos.length + ' colores</span>';
        html += htmlProgreso(progreso);
        html += htmlMarcaRecontar(articulos);
        html += '</button>';
    }

    $('#listaMedidas').html(html);

    var progresoTotal = calcularProgreso(obtenerArticulosDeProducto(idProductoActual));
    $('#resumenProducto').html(htmlProgreso(progresoTotal));
}


/* ============================================================
   PANTALLA 4: COLORES DE UNA MEDIDA (aquí se cuenta)
   ============================================================ */

function mostrarColores(idProducto, medida) {
    idProductoActual = idProducto;
    idFamiliaActual = buscarProducto(idProducto).idFamilia;
    medidaActual = medida;
    modoEdicion = false;
    vaciarDeshacer();
    pintarColores();

    var titulo = buscarProducto(idProducto).nombre;
    if (medida !== '') {
        titulo = titulo + ' · ' + medida;
    }
    cambiarPantalla('pantallaColores', titulo);
}

function pintarColores() {
    var articulos = obtenerArticulosDeMedida(idProductoActual, medidaActual);
    var html = '';

    if (articulos.length === 0) {
        html = '<p class="vacio">No quedan colores en esta medida.</p>';
    }
    for (var i = 0; i < articulos.length; i++) {
        html += htmlFilaArticulo(articulos[i]);
    }
    $('#listaArticulos').html(html);
    pintarResumenMedida();

    // Botones de medida anterior / siguiente
    var medidas = obtenerMedidasDeProducto(idProductoActual);
    var posicion = medidas.indexOf(medidaActual);
    var esLaUltima = posicion === medidas.length - 1;
    $('#botonMedidaAnterior').toggle(posicion > 0);
    $('#botonMedidaSiguiente').toggle(!esLaUltima);
    $('#botonTerminarTipo').toggle(esLaUltima);
    $('#botonRenombrarMedida').toggle(medidaActual !== '');

    if (modoEdicion) {
        $('#pantallaColores').addClass('editando');
        $('#botonModoEdicion').text('Terminar de quitar');
    } else {
        $('#pantallaColores').removeClass('editando');
        $('#botonModoEdicion').text('Quitar colores');
    }
}

// Circulito con el color; con rayas si no conocemos ese nombre
function htmlMuestraColor(nombreColor) {
    var codigoColor = obtenerCodigoColor(nombreColor);
    if (codigoColor === null) {
        return '<span class="muestra-color muestra-desconocida"></span>';
    }
    return '<span class="muestra-color" style="background:' + codigoColor + '"></span>';
}

function htmlFilaArticulo(articulo) {
    // Lo que se ve en grande es lo que hay apuntado en "color" (normalmente
    // la referencia: 701). Si la familia sabe qué color es esa referencia,
    // el nombre del color (Negro) sale debajo como aclaración.
    var textoPrincipal = articulo.color;
    var aclaracionColor = traducirColor(idFamiliaActual, articulo.color);
    if (textoPrincipal === '') {
        textoPrincipal = '—';
    }

    // El circulito usa el nombre del color si lo hay; si no, lo apuntado
    var nombreParaMuestra = articulo.color;
    if (aclaracionColor !== null) {
        nombreParaMuestra = aclaracionColor;
    }

    var valorCampo = '?';
    var claseEstado = 'sin-contar';
    if (articulo.cantidad !== null) {
        valorCampo = articulo.cantidad;
        claseEstado = 'contado';
    }

    if (estaPorRecontar(articulo)) {
        claseEstado = claseEstado + ' por-recontar';
    }

    var html = '';
    html += '<div class="fila-articulo ' + claseEstado + '" data-id="' + articulo.id + '">';
    html += htmlMuestraColor(nombreParaMuestra);
    html += '<span class="nombre-color">';
    html += '<span class="nombre-principal">' + escaparHtml(textoPrincipal) + '</span>';
    if (aclaracionColor !== null) {
        html += '<small class="aclaracion-color">' + escaparHtml(aclaracionColor) + '</small>';
    }
    if (articulo.cantidadAnterior !== null) {
        html += '<small class="anterior">Anterior: ' + articulo.cantidadAnterior + '</small>';
    }
    if (estaPorRecontar(articulo)) {
        html += '<small class="aviso-recontar">&#9888; Volver a contar</small>';
    }
    if (obtenerNota(articulo) !== '') {
        html += '<small class="nota-articulo">&#9998; ' + escaparHtml(obtenerNota(articulo)) + '</small>';
    }
    html += '</span>';
    // Abre la ventana de nota (y de recontar, en modo encargado)
    html += '<button type="button" class="boton-nota">Nota</button>';
    html += '<button type="button" class="boton-cantidad boton-restar">&minus;</button>';
    // Al tocar el número se abre el teclado grande (ver ayudas.js)
    html += '<button type="button" class="campo-cantidad">' + valorCampo + '</button>';
    html += '<button type="button" class="boton-cantidad boton-sumar">+</button>';
    html += '<button type="button" class="boton-quitar-articulo">Quitar</button>';
    html += '</div>';
    return html;
}

function pintarResumenMedida() {
    var progreso = calcularProgreso(obtenerArticulosDeMedida(idProductoActual, medidaActual));
    $('#resumenMedida').html(htmlProgreso(progreso));
}

// Actualiza solo una fila (más rápido que repintar todo al pulsar + o −)
function refrescarFila(idArticulo) {
    var articulo = buscarArticulo(idArticulo);
    var fila = $('.fila-articulo[data-id="' + idArticulo + '"]');

    if (articulo.cantidad === null) {
        fila.find('.campo-cantidad').text('?');
        fila.removeClass('contado').addClass('sin-contar');
    } else {
        fila.find('.campo-cantidad').text(articulo.cantidad);
        fila.removeClass('sin-contar').addClass('contado');
    }
    pintarResumenMedida();

    // Pequeño destello para que se vea que se ha guardado
    fila.addClass('recien-cambiado');
    setTimeout(function () {
        fila.removeClass('recien-cambiado');
    }, 400);
}

// TODOS los cambios de cantidad pasan por aquí:
// guarda para deshacer, cambia, refresca y comprueba si se ha terminado algo.
//   tipo "sumar": valor 1 o -1
//   tipo "poner": valor = número escrito con el teclado
function cambiarCantidadArticulo(idArticulo, tipo, valor) {
    var articulo = buscarArticulo(idArticulo);
    if (articulo === null) {
        return;
    }
    var cantidadAntes = articulo.cantidad;

    // Si no cambia nada (por ejemplo, restar estando en 0), no hacemos nada
    if (tipo === 'poner' && cantidadAntes === valor) {
        return;
    }
    if (tipo === 'sumar' && valor < 0 && cantidadAntes === 0) {
        return;
    }

    var articulosMedida = obtenerArticulosDeMedida(idProductoActual, medidaActual);
    var medidaEstabaTerminada = estaTodoContado(articulosMedida);
    var inventarioEstabaTerminado = estaTodoContado(datos.articulos);

    guardarParaDeshacer(idArticulo, tipo, valor, cantidadAntes);
    cambiarCantidad(idArticulo, tipo, valor);
    refrescarFila(idArticulo);

    if (!inventarioEstabaTerminado && estaTodoContado(datos.articulos)) {
        avisarInventarioTerminado();
    } else if (!medidaEstabaTerminada && estaTodoContado(articulosMedida)) {
        avisarMedidaTerminada();
    }
}

function sumarUno(idArticulo) {
    vibrarCorto();
    cambiarCantidadArticulo(idArticulo, 'sumar', 1);
}

function restarUno(idArticulo) {
    vibrarCorto();
    cambiarCantidadArticulo(idArticulo, 'sumar', -1);
}


/* ============================================================
   REPINTAR SIN MOVERSE
   Vuelve a dibujar la pantalla en la que estamos sin cambiar de
   pantalla (y sin borrar el "Deshacer"). Se usa, por ejemplo,
   después de guardar una nota o marcar un artículo.
   Si lo que estábamos viendo ya no existe, volvemos a donde se pueda.
   ============================================================ */

function repintarSinMover() {
    if (pantallaActual === 'pantallaInicio') {
        pintarFamilias();
        return;
    }
    if (pantallaActual === 'pantallaHerramientas') {
        return;
    }
    if (pantallaActual === 'pantallaPanel') {
        pintarPanel();
        return;
    }
    if (pantallaActual === 'pantallaDiferencias') {
        pintarDiferencias();
        return;
    }

    if (buscarFamilia(idFamiliaActual) === null) {
        mostrarInicio();
        return;
    }
    if (pantallaActual === 'pantallaFamilia') {
        pintarProductos();
        pintarCodigosColor();
        $('#tituloPantalla').text(buscarFamilia(idFamiliaActual).nombre);
        pintarMigas();
        return;
    }

    if (buscarProducto(idProductoActual) === null) {
        mostrarFamilia(idFamiliaActual);
        return;
    }
    if (pantallaActual === 'pantallaProducto') {
        pintarMedidas();
        pintarMigas();
        return;
    }

    if (pantallaActual === 'pantallaColores') {
        if (obtenerArticulosDeMedida(idProductoActual, medidaActual).length === 0) {
            mostrarProducto(idProductoActual);
        } else {
            pintarColores();
        }
    }
}

function avisarMedidaTerminada() {
    var producto = buscarProducto(idProductoActual);
    var medidas = obtenerMedidasDeProducto(idProductoActual);
    var posicion = medidas.indexOf(medidaActual);
    var nombreMedida = medidaActual;
    if (nombreMedida === '') {
        nombreMedida = producto.nombre;
    }

    if (posicion < medidas.length - 1) {
        var siguiente = medidas[posicion + 1];
        mostrarAviso('¡' + nombreMedida + ' terminada!', 'Ya están contados todos sus colores.',
            'Seguir con ' + siguiente + ' \u203A', function () {
                cambiarDeMedida(1);
            }, 'Quedarme aquí');
    } else {
        mostrarAviso('¡' + producto.nombre + ' terminado!', 'Ya están contadas todas las medidas y colores.',
            'Elegir otro tipo', function () {
                mostrarFamilia(idFamiliaActual);
            }, 'Quedarme aquí');
    }
}

// Cuando se cuenta el último artículo de todo el inventario
function avisarInventarioTerminado() {
    descargarCopiaSeguridad();
    mostrarAviso('¡Inventario completo!',
        'Está todo contado. Se ha guardado una copia de seguridad en Descargas.',
        'Volver al inicio', mostrarInicio, 'Quedarme aquí');
}

// Pasa a la medida anterior (-1) o siguiente (+1)
function cambiarDeMedida(salto) {
    var medidas = obtenerMedidasDeProducto(idProductoActual);
    var posicion = medidas.indexOf(medidaActual) + salto;
    if (posicion >= 0 && posicion < medidas.length) {
        mostrarColores(idProductoActual, medidas[posicion]);
    }
}


/* ============================================================
   PANTALLA 5: HERRAMIENTAS
   ============================================================ */

function mostrarHerramientas() {
    if (!modoEncargado) {
        return;
    }
    if (!esPantallaDeEncargado(pantallaActual)) {
        pantallaAntesDeHerramientas = pantallaActual;
    }
    rellenarSelectorPlantilla();
    pintarTextoUltimaCopia();
    cambiarPantalla('pantallaHerramientas', 'Herramientas');
}

// Rellena el desplegable con: Todo, cada familia y, dentro, sus productos
function rellenarSelectorPlantilla() {
    var html = '<option value="todo">Todo el inventario</option>';

    for (var i = 0; i < datos.familias.length; i++) {
        var familia = datos.familias[i];
        html += '<option value="familia-' + familia.id + '">' + escaparHtml(familia.nombre) + ' (toda la familia)</option>';

        var productos = obtenerProductosDeFamilia(familia.id);
        for (var j = 0; j < productos.length; j++) {
            html += '<option value="producto-' + productos[j].id + '">&nbsp;&nbsp;&nbsp;' + escaparHtml(productos[j].nombre) + '</option>';
        }
    }
    $('#selectorPlantilla').html(html);

    // Si venimos de una familia o producto, lo dejamos ya elegido
    if (pantallaAntesDeHerramientas === 'pantallaProducto' || pantallaAntesDeHerramientas === 'pantallaColores') {
        $('#selectorPlantilla').val('producto-' + idProductoActual);
    } else if (pantallaAntesDeHerramientas === 'pantallaFamilia') {
        $('#selectorPlantilla').val('familia-' + idFamiliaActual);
    }
}

function pintarTextoUltimaCopia() {
    var dias = diasDesdeUltimaCopia();
    var texto = 'Todavía no se ha hecho ninguna copia.';
    if (dias === 0) {
        texto = 'Última copia: hoy.';
    } else if (dias === 1) {
        texto = 'Última copia: ayer.';
    } else if (dias !== null) {
        texto = 'Última copia: hace ' + dias + ' días.';
    }
    $('#textoUltimaCopia').text(texto);
}

// Enseña qué hay en la copia y qué hay ahora, y pregunta antes de sustituir
function preguntarRestaurarCopia(datosCopia, nombreArchivo) {
    var fechaCopia = 'fecha desconocida (' + nombreArchivo + ')';
    if (datosCopia.ajustes && datosCopia.ajustes.fechaUltimaCopia) {
        fechaCopia = formatearFechaHora(datosCopia.ajustes.fechaUltimaCopia);
    }

    var texto = '';
    texto += 'COPIA: ' + fechaCopia + '\n';
    texto += resumirDatos(datosCopia) + '\n\n';
    texto += 'AHORA EN ESTE APARATO:\n';
    texto += resumirDatos(datos) + '\n\n';
    texto += 'Lo que hay ahora se sustituirá por la copia.';

    mostrarAviso('¿Restaurar esta copia?', texto, 'Sí, restaurar la copia', function () {
        restaurarDatos(datosCopia, function () {
            mostrarAviso('Copia restaurada', resumirDatos(datos), 'Vale', mostrarInicio, '');
        });
    }, 'Cancelar');
}

function leerFilasEnBlanco() {
    var numero = parseInt($('#campoFilasBlanco').val(), 10);
    if (isNaN(numero) || numero < 0) {
        numero = 0;
    }
    return numero;
}


/* ============================================================
   EVENTOS (qué pasa al pulsar cada cosa)
   ============================================================ */

// Convierte "10 cm, 15 cm ,, 20 cm" en ["10 cm", "15 cm", "20 cm"]
function separarPorComas(texto) {
    var partes = texto.split(',');
    var resultado = [];
    for (var i = 0; i < partes.length; i++) {
        var parte = partes[i].trim();
        if (parte !== '') {
            resultado.push(parte);
        }
    }
    return resultado;
}

// Copia el tipo actual (medidas y colores) con otro nombre y va a él
function preguntarDuplicarProducto() {
    var producto = buscarProducto(idProductoActual);
    var nombre = pedirNombre('Nombre del tipo nuevo.\nSe copiarán todas las medidas y colores de "' +
        producto.nombre + '" (sin cantidades ni notas):', '');
    if (nombre !== null) {
        duplicarProducto(idProductoActual, nombre, function (respuesta) {
            mostrarProducto(respuesta.id);
        });
    }
}

// Avisa de los nombres que no se han creado porque ya existían
function avisarRepetidos(repetidos) {
    if (repetidos.length === 1) {
        alert('"' + repetidos[0] + '" ya existía, no se ha repetido.');
    } else if (repetidos.length > 1) {
        alert('Estos ya existían y no se han repetido: ' + repetidos.join(', ') + '.');
    }
}

function pedirNombre(mensaje, valorInicial) {
    var nombre = prompt(mensaje, valorInicial);
    if (nombre === null) {
        return null;
    }
    nombre = nombre.trim();
    if (nombre === '') {
        return null;
    }
    return nombre;
}

function prepararEventos() {

    /* ----- Cabecera ----- */
    $('#botonVolver').on('click', volverAtras);
    $('#botonAtrasInferior').on('click', volverAtras);
    $('#botonInicioInferior').on('click', mostrarInicio);
    $('#botonHerramientas').on('click', mostrarHerramientas);
    $('#botonEntrarEncargado').on('click', entrarModoEncargado);
    $('#botonSalirEncargado').on('click', salirModoEncargado);

    $('#migas').on('click', '.miga', function (evento) {
        evento.preventDefault();
        var destino = $(this).data('destino');
        if (destino === 'inicio') {
            mostrarInicio();
        } else if (destino === 'familia') {
            mostrarFamilia(idFamiliaActual);
        } else if (destino === 'producto') {
            mostrarProducto(idProductoActual);
        }
    });

    /* ----- Familias ----- */
    $('#listaFamilias').on('click', '.tarjeta-familia', function () {
        mostrarFamilia($(this).data('id'));
    });

    // Se pueden crear varias familias de golpe separándolas por comas
    $('#formularioNuevaFamilia').on('submit', function (evento) {
        evento.preventDefault();
        var nombres = separarPorComas($('#campoNombreFamilia').val());
        if (nombres.length === 0) {
            return;
        }
        crearFamilias(nombres, function (resultado) {
            $('#campoNombreFamilia').val('');
            pintarFamilias();
            avisarRepetidos(resultado.repetidos);
        });
    });

    $('#botonRenombrarFamilia').on('click', function () {
        var familia = buscarFamilia(idFamiliaActual);
        var nombre = pedirNombre('Nuevo nombre de la familia:', familia.nombre);
        if (nombre !== null) {
            renombrarFamilia(idFamiliaActual, nombre, function () {
                mostrarFamilia(idFamiliaActual);
            });
        }
    });

    $('#botonBorrarFamilia').on('click', function () {
        var familia = buscarFamilia(idFamiliaActual);
        if (confirm('¿Borrar la familia "' + familia.nombre + '" con todos sus productos y recuentos?')) {
            borrarFamilia(idFamiliaActual, mostrarInicio);
        }
    });

    $('#botonImprimirFamilia').on('click', function () {
        imprimirPlantilla('familia-' + idFamiliaActual, 5);
    });

    /* ----- Códigos de color de la familia ----- */
    $('#formularioCodigoColor').on('submit', function (evento) {
        evento.preventDefault();
        var codigo = $('#campoCodigo').val().trim();
        var nombreColor = $('#campoNombreCodigo').val().trim();
        if (codigo === '' || nombreColor === '') {
            alert('Escribe el código y el color.');
            return;
        }
        ponerCodigoColor(idFamiliaActual, codigo, nombreColor, function () {
            $('#campoCodigo').val('').focus();
            $('#campoNombreCodigo').val('');
            pintarCodigosColor();
        });
    });

    $('#listaCodigosColor').on('click', '.boton-quitar-codigo', function () {
        var codigo = String($(this).data('codigo'));
        if (confirm('¿Quitar el código ' + codigo + '?')) {
            quitarCodigoColor(idFamiliaActual, codigo, pintarCodigosColor);
        }
    });

    /* ----- Productos ----- */
    $('#listaProductos').on('click', '.tarjeta-producto', function () {
        mostrarProducto($(this).data('id'));
    });

    // Se pueden crear varios tipos de golpe separándolos por comas
    $('#formularioNuevoProducto').on('submit', function (evento) {
        evento.preventDefault();
        var nombres = separarPorComas($('#campoNombreProducto').val());
        if (nombres.length === 0) {
            return;
        }
        crearProductos(idFamiliaActual, nombres, function (resultado) {
            $('#campoNombreProducto').val('');
            avisarRepetidos(resultado.repetidos);
            if (nombres.length === 1 && resultado.creados.length === 1) {
                // Si es uno solo, vamos directos a él para darle medidas y colores
                mostrarProducto(resultado.creados[0]);
            } else {
                // Si son varios, nos quedamos viendo la lista de tipos
                pintarProductos();
            }
        });
    });

    $('#botonRenombrarProducto').on('click', function () {
        var producto = buscarProducto(idProductoActual);
        var nombre = pedirNombre('Nuevo nombre del tipo:', producto.nombre);
        if (nombre !== null) {
            renombrarProducto(idProductoActual, nombre, function () {
                mostrarProducto(idProductoActual);
            });
        }
    });

    $('#botonBorrarProducto').on('click', function () {
        var producto = buscarProducto(idProductoActual);
        if (confirm('¿Borrar el tipo "' + producto.nombre + '" con todas sus medidas y colores?')) {
            borrarProducto(idProductoActual, function () {
                mostrarFamilia(idFamiliaActual);
            });
        }
    });

    $('#botonDuplicarProducto').on('click', preguntarDuplicarProducto);
    $('#botonDuplicarDesdeColores').on('click', preguntarDuplicarProducto);

    $('#botonImprimirProducto').on('click', function () {
        imprimirPlantilla('producto-' + idProductoActual, 5);
    });

    /* ----- Medidas ----- */
    $('#listaMedidas').on('click', '.tarjeta-medida', function () {
        var medidas = obtenerMedidasDeProducto(idProductoActual);
        var posicion = $(this).data('posicion');
        mostrarColores(idProductoActual, medidas[posicion]);
    });

    $('#botonMedidaAnterior').on('click', function () {
        cambiarDeMedida(-1);
    });

    $('#botonMedidaSiguiente').on('click', function () {
        cambiarDeMedida(1);
    });

    // Al acabar la última medida se vuelve a la familia para elegir otro tipo
    $('#botonTerminarTipo').on('click', function () {
        mostrarFamilia(idFamiliaActual);
    });

    $('#botonRenombrarMedida').on('click', function () {
        var nombre = pedirNombre('Nuevo nombre de la medida:', medidaActual);
        if (nombre !== null) {
            renombrarMedida(idProductoActual, medidaActual, nombre, function () {
                mostrarColores(idProductoActual, nombre);
            });
        }
    });

    /* ----- Alta de medidas y colores ----- */
    $('#formularioNuevosArticulos').on('submit', function (evento) {
        evento.preventDefault();
        var medidas = separarPorComas($('#campoMedidas').val());
        var colores = separarPorComas($('#campoColores').val());

        if (medidas.length === 0 && colores.length === 0) {
            alert('Escribe al menos una medida o un color.');
            return;
        }

        crearArticulosCombinados(idProductoActual, medidas, colores, function (creados) {
            $('#campoMedidas').val('');
            $('#campoColores').val('');
            if (creados === 0) {
                alert('Esas combinaciones ya existían. No se ha creado nada nuevo.');
            }
            mostrarProducto(idProductoActual);
        });
    });

    // "Falta un color": añade un color a la medida que se está contando
    $('#botonFaltaColor').on('click', function () {
        var texto = prompt('Escribe el color que falta:');
        if (texto === null) {
            return;
        }
        var colores = separarPorComas(texto);
        if (colores.length === 0) {
            return;
        }
        crearArticulosCombinados(idProductoActual, [medidaActual], colores, function (creados) {
            if (creados === 0) {
                alert('Ese color ya está en la lista.');
            }
            pintarColores();
        });
    });

    /* ----- Recuento ----- */

    $('#listaArticulos').on('click', '.boton-sumar', function () {
        sumarUno($(this).closest('.fila-articulo').data('id'));
    });

    $('#listaArticulos').on('click', '.boton-restar', function () {
        restarUno($(this).closest('.fila-articulo').data('id'));
    });

    // Al tocar el número se abre el teclado grande
    $('#listaArticulos').on('click', '.campo-cantidad', function () {
        abrirTeclado($(this).closest('.fila-articulo').data('id'));
    });

    $('#listaArticulos').on('click', '.boton-nota', function () {
        abrirVentanaArticulo($(this).closest('.fila-articulo').data('id'));
    });

    $('#botonModoEdicion').on('click', function () {
        modoEdicion = !modoEdicion;
        pintarColores();
    });

    $('#listaArticulos').on('click', '.boton-quitar-articulo', function () {
        var id = $(this).closest('.fila-articulo').data('id');
        var articulo = buscarArticulo(id);
        var descripcion = (articulo.medida + ' ' + articulo.color).trim();
        if (confirm('¿Quitar "' + descripcion + '"?')) {
            borrarArticulo(id, function () {
                // Si la medida se queda sin colores, volvemos a las medidas
                if (obtenerArticulosDeMedida(idProductoActual, medidaActual).length === 0) {
                    mostrarProducto(idProductoActual);
                } else {
                    pintarColores();
                }
            });
        }
    });

    /* ----- Herramientas ----- */
    $('#botonImprimirPlantilla').on('click', function () {
        imprimirPlantilla($('#selectorPlantilla').val(), leerFilasEnBlanco());
    });

    $('#botonDescargarPlantillaCsv').on('click', function () {
        descargarPlantillaCsv($('#selectorPlantilla').val(), leerFilasEnBlanco());
    });

    $('#botonExportarRecuento').on('click', exportarRecuentoCsv);

    $('#botonNuevoInventario').on('click', function () {
        if (confirm('¿Empezar un inventario nuevo? Todas las cantidades quedarán "sin contar". Antes se descargará una copia de seguridad.')) {
            descargarCopiaSeguridad();
            empezarNuevoInventario(function () {
                alert('Listo. Ya puedes empezar a contar.');
                mostrarInicio();
            });
        }
    });

    $('#botonDescargarCopia').on('click', function () {
        descargarCopiaSeguridad();
        pintarTextoUltimaCopia();
    });

    $('#campoArchivoCopia').on('change', function () {
        var archivo = this.files[0];
        if (!archivo) {
            return;
        }
        leerCopiaSeguridad(archivo, function (datosCopia) {
            if (datosCopia === null) {
                alert('Ese archivo no es una copia válida.');
                return;
            }
            preguntarRestaurarCopia(datosCopia, archivo.name);
        });
        $(this).val('');
    });

    $('.boton-tamano').on('click', function () {
        cambiarTamanoLetra($(this).data('tamano'));
        aplicarTamanoLetra();
    });

    $('#botonCambiarCodigo').on('click', function () {
        var codigo = prompt('Escribe el código nuevo (4 cifras):');
        if (codigo === null) {
            return;
        }
        codigo = codigo.trim();
        if (!/^[0-9]{4}$/.test(codigo)) {
            alert('Tienen que ser 4 cifras.');
            return;
        }
        cambiarCodigoEncargado(codigo, function () {
            alert('Código cambiado.');
        });
    });

    $('#botonBorrarTodo').on('click', function () {
        if (confirm('¿Seguro que quieres borrar TODO? Esto no se puede deshacer.')) {
            if (confirm('Última confirmación: se borrarán todas las familias, productos y recuentos.')) {
                borrarTodosLosDatos(mostrarInicio);
            }
        }
    });
}
