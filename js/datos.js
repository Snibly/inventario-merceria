/* ============================================================
   datos.js
   Todo lo relacionado con guardar y leer la información.
   Los datos se guardan en el navegador de cada aparato
   (localStorage). Para pasarlos de un aparato a otro se usan
   las copias de seguridad (.json).

   Estructura:
     familias:  { id, nombre, codigosColor }
                codigosColor = { '701': 'Negro', '501': 'Rojo', ... }
     productos: { id, idFamilia, nombre }
     articulos: { id, idProducto, medida, color,
                  cantidad, cantidadAnterior, recontar, nota }
                cantidad = null significa "todavía sin contar"
                recontar = 1 si el encargado ha pedido volver a contarlo
     ajustes:   { codigoEncargado, fechaUltimaCopia }

   Las funciones que cambian algo reciben al final "alTerminar":
   una función que se llama cuando el cambio ya está guardado
   (por ejemplo, para volver a dibujar la pantalla).
   ============================================================ */

var CLAVE_ALMACEN = 'inventarioMerceria';
var CODIGO_INICIAL = '1234';

var datos = datosVacios();

function datosVacios() {
    return {
        familias: [],
        productos: [],
        articulos: [],
        siguienteId: 1,
        ajustes: { codigoEncargado: CODIGO_INICIAL, fechaUltimaCopia: null }
    };
}

// Si los datos son de una versión anterior y les falta algo, lo añadimos
function completarDatos() {
    var i;
    if (!datos.siguienteId) {
        datos.siguienteId = 1;
    }
    if (!datos.ajustes) {
        datos.ajustes = { codigoEncargado: CODIGO_INICIAL };
    }
    if (datos.ajustes.fechaUltimaCopia === undefined) {
        datos.ajustes.fechaUltimaCopia = null;
    }
    for (i = 0; i < datos.familias.length; i++) {
        if (!datos.familias[i].codigosColor) {
            datos.familias[i].codigosColor = {};
        }
    }
    for (i = 0; i < datos.articulos.length; i++) {
        if (datos.articulos[i].recontar === undefined) {
            datos.articulos[i].recontar = 0;
        }
        if (datos.articulos[i].nota === undefined) {
            datos.articulos[i].nota = '';
        }
    }
}

// Llama a alTerminar (si se ha pasado) con lo que haga falta
function terminar(alTerminar, respuesta) {
    if (alTerminar) {
        alTerminar(respuesta);
    }
}


/* ---------- Guardar y cargar ---------- */

function cargarDatos() {
    try {
        var texto = localStorage.getItem(CLAVE_ALMACEN);
        if (texto) {
            datos = JSON.parse(texto);
        }
        completarDatos();
    } catch (error) {
        alert('No se han podido leer los datos guardados.');
    }
}

// Pide al navegador que estos datos sean permanentes: así no los borra
// por su cuenta aunque la tablet se quede con poco espacio.
// (En una app instalada desde Chrome se concede automáticamente.)
function pedirAlmacenamientoPermanente() {
    if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
    }
}

function guardarDatos() {
    try {
        localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(datos));
    } catch (error) {
        alert('¡Atención! No se ha podido guardar. Descarga una copia de seguridad.');
    }
}

function nuevoId() {
    var id = datos.siguienteId;
    datos.siguienteId = datos.siguienteId + 1;
    return id;
}

// Busca en una lista el elemento con ese id
function buscarPorId(lista, id) {
    for (var i = 0; i < lista.length; i++) {
        if (lista[i].id === id) {
            return lista[i];
        }
    }
    return null;
}


/* ---------- Familias ---------- */

function buscarFamilia(id) {
    return buscarPorId(datos.familias, id);
}

// Busca en una lista un elemento por su nombre (sin mirar mayúsculas ni tildes)
function existeNombre(lista, nombre) {
    for (var i = 0; i < lista.length; i++) {
        if (compararTextos(lista[i].nombre, nombre) === 0) {
            return true;
        }
    }
    return false;
}

// Crea una familia por cada nombre de la lista (["Cremalleras", "Bies"]).
// Las que ya existen no se repiten.
// alTerminar(resultado): resultado.creados = ids nuevos, resultado.repetidos = nombres que ya estaban
function crearFamilias(listaNombres, alTerminar) {
    var resultado = { creados: [], repetidos: [] };
    for (var i = 0; i < listaNombres.length; i++) {
        if (existeNombre(datos.familias, listaNombres[i])) {
            resultado.repetidos.push(listaNombres[i]);
        } else {
            var familia = { id: nuevoId(), nombre: listaNombres[i], codigosColor: {} };
            datos.familias.push(familia);
            resultado.creados.push(familia.id);
        }
    }
    guardarDatos();
    terminar(alTerminar, resultado);
}

function renombrarFamilia(id, nombreNuevo, alTerminar) {
    buscarFamilia(id).nombre = nombreNuevo;
    guardarDatos();
    terminar(alTerminar);
}

// Borra la familia y todo lo que tiene dentro
function borrarFamilia(id, alTerminar) {
    var productos = obtenerProductosDeFamilia(id);
    for (var i = 0; i < productos.length; i++) {
        quitarArticulosDeProducto(productos[i].id);
    }
    datos.productos = datos.productos.filter(function (producto) {
        return producto.idFamilia !== id;
    });
    datos.familias = datos.familias.filter(function (familia) {
        return familia.id !== id;
    });
    guardarDatos();
    terminar(alTerminar);
}


/* ---------- Productos (tipos) ---------- */

function buscarProducto(id) {
    return buscarPorId(datos.productos, id);
}

function obtenerProductosDeFamilia(idFamilia) {
    return datos.productos.filter(function (producto) {
        return producto.idFamilia === idFamilia;
    });
}

// Crea un tipo por cada nombre de la lista (["Normales", "Invisibles"]) en esa familia.
// Los que ya existen en la familia no se repiten.
// alTerminar(resultado): resultado.creados = ids nuevos, resultado.repetidos = nombres que ya estaban
function crearProductos(idFamilia, listaNombres, alTerminar) {
    var resultado = { creados: [], repetidos: [] };
    var tiposDeLaFamilia = obtenerProductosDeFamilia(idFamilia);
    for (var i = 0; i < listaNombres.length; i++) {
        if (existeNombre(tiposDeLaFamilia, listaNombres[i])) {
            resultado.repetidos.push(listaNombres[i]);
        } else {
            var producto = { id: nuevoId(), idFamilia: idFamilia, nombre: listaNombres[i] };
            datos.productos.push(producto);
            tiposDeLaFamilia.push(producto);
            resultado.creados.push(producto.id);
        }
    }
    guardarDatos();
    terminar(alTerminar, resultado);
}

function renombrarProducto(id, nombreNuevo, alTerminar) {
    buscarProducto(id).nombre = nombreNuevo;
    guardarDatos();
    terminar(alTerminar);
}

function borrarProducto(id, alTerminar) {
    quitarArticulosDeProducto(id);
    datos.productos = datos.productos.filter(function (producto) {
        return producto.id !== id;
    });
    guardarDatos();
    terminar(alTerminar);
}

// Copia un tipo con todas sus medidas y colores (sin cantidades ni notas).
// alTerminar(respuesta): respuesta.id es el id del tipo nuevo
function duplicarProducto(id, nombreNuevo, alTerminar) {
    var original = buscarProducto(id);
    var copia = { id: nuevoId(), idFamilia: original.idFamilia, nombre: nombreNuevo };
    datos.productos.push(copia);

    var articulos = obtenerArticulosDeProducto(id);
    for (var i = 0; i < articulos.length; i++) {
        datos.articulos.push(articuloNuevo(copia.id, articulos[i].medida, articulos[i].color));
    }
    guardarDatos();
    terminar(alTerminar, { id: copia.id });
}


/* ---------- Artículos (cada medida + color) ---------- */

function buscarArticulo(id) {
    return buscarPorId(datos.articulos, id);
}

function articuloNuevo(idProducto, medida, color) {
    return {
        id: nuevoId(),
        idProducto: idProducto,
        medida: medida,
        color: color,
        cantidad: null,
        cantidadAnterior: null,
        recontar: 0,
        nota: ''
    };
}

// Compara dos textos teniendo en cuenta los números:
// "12cm" va antes que "14cm", y "9" antes que "10".
// Sin números, ordena alfabéticamente sin distinguir mayúsculas ni tildes.
function compararTextos(textoA, textoB) {
    return textoA.localeCompare(textoB, 'es', { numeric: true, sensitivity: 'base' });
}

// Artículos de un producto ordenados por medida y, dentro, por color
function obtenerArticulosDeProducto(idProducto) {
    var articulos = datos.articulos.filter(function (articulo) {
        return articulo.idProducto === idProducto;
    });
    articulos.sort(function (articuloA, articuloB) {
        var porMedida = compararTextos(articuloA.medida, articuloB.medida);
        if (porMedida !== 0) {
            return porMedida;
        }
        return compararTextos(articuloA.color, articuloB.color);
    });
    return articulos;
}

function obtenerArticulosDeFamilia(idFamilia) {
    var resultado = [];
    var productos = obtenerProductosDeFamilia(idFamilia);
    for (var i = 0; i < productos.length; i++) {
        resultado = resultado.concat(obtenerArticulosDeProducto(productos[i].id));
    }
    return resultado;
}

// Comprueba si ya existe esa medida + color en el producto
function existeArticulo(idProducto, medida, color) {
    var articulos = obtenerArticulosDeProducto(idProducto);
    for (var i = 0; i < articulos.length; i++) {
        var mismaMedida = compararTextos(articulos[i].medida, medida) === 0;
        var mismoColor = compararTextos(articulos[i].color, color) === 0;
        if (mismaMedida && mismoColor) {
            return true;
        }
    }
    return false;
}

// Crea un artículo por cada medida combinada con cada color.
// alTerminar(creados) recibe cuántos artículos nuevos se han creado.
function crearArticulosCombinados(idProducto, listaMedidas, listaColores, alTerminar) {
    // Si una lista viene vacía, usamos "" para que la combinación funcione igual
    if (listaMedidas.length === 0) {
        listaMedidas = [''];
    }
    if (listaColores.length === 0) {
        listaColores = [''];
    }

    var creados = 0;
    for (var m = 0; m < listaMedidas.length; m++) {
        for (var c = 0; c < listaColores.length; c++) {
            if (!existeArticulo(idProducto, listaMedidas[m], listaColores[c])) {
                datos.articulos.push(articuloNuevo(idProducto, listaMedidas[m], listaColores[c]));
                creados = creados + 1;
            }
        }
    }
    guardarDatos();
    terminar(alTerminar, creados);
}

// Lista de medidas distintas de un producto, ya ordenadas
function obtenerMedidasDeProducto(idProducto) {
    var medidas = [];
    var articulos = obtenerArticulosDeProducto(idProducto);
    for (var i = 0; i < articulos.length; i++) {
        if (medidas.indexOf(articulos[i].medida) === -1) {
            medidas.push(articulos[i].medida);
        }
    }
    return medidas;
}

// Artículos (colores) de una medida concreta de un producto
function obtenerArticulosDeMedida(idProducto, medida) {
    return obtenerArticulosDeProducto(idProducto).filter(function (articulo) {
        return articulo.medida === medida;
    });
}

function renombrarMedida(idProducto, medidaVieja, medidaNueva, alTerminar) {
    var articulos = obtenerArticulosDeMedida(idProducto, medidaVieja);
    for (var i = 0; i < articulos.length; i++) {
        articulos[i].medida = medidaNueva;
    }
    guardarDatos();
    terminar(alTerminar);
}

function borrarArticulo(id, alTerminar) {
    datos.articulos = datos.articulos.filter(function (articulo) {
        return articulo.id !== id;
    });
    guardarDatos();
    terminar(alTerminar);
}

function quitarArticulosDeProducto(idProducto) {
    datos.articulos = datos.articulos.filter(function (articulo) {
        return articulo.idProducto !== idProducto;
    });
}


/* ---------- Notas ---------- */

// Nota de un artículo ("" para quitarla)
function ponerNota(id, nota, alTerminar) {
    buscarArticulo(id).nota = nota.substring(0, 255);
    guardarDatos();
    terminar(alTerminar);
}

function obtenerNota(articulo) {
    if (!articulo.nota) {
        return '';
    }
    return articulo.nota;
}


/* ---------- Recontar ---------- */

// Marca (true) o desmarca (false) una lista de artículos para recontar
function marcarRecontar(listaIds, marcar, alTerminar) {
    var valor = 0;
    if (marcar) {
        valor = 1;
    }
    for (var i = 0; i < listaIds.length; i++) {
        var articulo = buscarArticulo(listaIds[i]);
        if (articulo !== null) {
            articulo.recontar = valor;
        }
    }
    guardarDatos();
    terminar(alTerminar);
}

function estaPorRecontar(articulo) {
    return articulo.recontar === 1;
}

// Cuántos artículos de una lista están marcados para recontar
function contarPorRecontar(listaArticulos) {
    var total = 0;
    for (var i = 0; i < listaArticulos.length; i++) {
        if (estaPorRecontar(listaArticulos[i])) {
            total = total + 1;
        }
    }
    return total;
}

// Todos los artículos marcados para recontar
function obtenerArticulosPorRecontar() {
    return datos.articulos.filter(estaPorRecontar);
}


/* ---------- Cantidades ---------- */

// Cambia la cantidad de un artículo.
//   tipo "sumar": valor es 1 o -1 (nunca baja de 0)
//   tipo "poner": valor es el número (o null = sin contar)
// Al contarlo se le quita la marca de recontar.
function cambiarCantidad(idArticulo, tipo, valor) {
    var articulo = buscarArticulo(idArticulo);

    if (tipo === 'sumar') {
        var actual = articulo.cantidad;
        if (actual === null) {
            actual = 0;
        }
        articulo.cantidad = Math.max(0, actual + valor);
    } else {
        articulo.cantidad = valor;
    }
    articulo.recontar = 0;
    guardarDatos();
}

// true si TODOS los artículos de la lista están contados (y hay alguno)
function estaTodoContado(listaArticulos) {
    var progreso = calcularProgreso(listaArticulos);
    return progreso.total > 0 && progreso.contados === progreso.total;
}

// Cuenta cuántos artículos de una lista ya están contados
function calcularProgreso(listaArticulos) {
    var contados = 0;
    for (var i = 0; i < listaArticulos.length; i++) {
        if (listaArticulos[i].cantidad !== null) {
            contados = contados + 1;
        }
    }
    return { total: listaArticulos.length, contados: contados };
}

// Guarda lo contado como "anterior", deja todo sin contar y quita las marcas
function empezarNuevoInventario(alTerminar) {
    for (var i = 0; i < datos.articulos.length; i++) {
        var articulo = datos.articulos[i];
        if (articulo.cantidad !== null) {
            articulo.cantidadAnterior = articulo.cantidad;
        }
        articulo.cantidad = null;
        articulo.recontar = 0;
    }
    guardarDatos();
    terminar(alTerminar);
}

// Borra familias, productos y recuentos, pero conserva el código del encargado
function borrarTodosLosDatos(alTerminar) {
    var codigo = datos.ajustes.codigoEncargado;
    datos = datosVacios();
    datos.ajustes.codigoEncargado = codigo;
    guardarDatos();
    terminar(alTerminar);
}


/* ---------- Copias de seguridad ---------- */

// Comprueba que un objeto tiene la forma de una copia de esta app
function esCopiaValida(datosCopia) {
    return datosCopia && datosCopia.familias && datosCopia.productos && datosCopia.articulos;
}

// Resumen de un conjunto de datos (los actuales o los de una copia):
// "4 familias, 120 artículos, 80 contados"
function resumirDatos(conjunto) {
    var progreso = calcularProgreso(conjunto.articulos);
    return escribirCantidad(conjunto.familias.length, 'familia', 'familias') + ', ' +
           escribirCantidad(progreso.total, 'artículo', 'artículos') + ', ' +
           escribirCantidad(progreso.contados, 'contado', 'contados');
}

// escribirCantidad(1, 'familia', 'familias') -> "1 familia"
// escribirCantidad(3, 'familia', 'familias') -> "3 familias"
function escribirCantidad(numero, singular, plural) {
    if (numero === 1) {
        return numero + ' ' + singular;
    }
    return numero + ' ' + plural;
}

// Sustituye todos los datos por los de una copia de seguridad.
// Si la copia viene de la versión del ordenador de la tienda (sin
// "siguienteId"), se calcula para que los ids nuevos no se repitan.
function restaurarDatos(datosCopia, alTerminar) {
    if (!esCopiaValida(datosCopia)) {
        return;
    }
    datos = datosCopia;
    completarDatos();

    var mayorId = 0;
    var listas = [datos.familias, datos.productos, datos.articulos];
    for (var l = 0; l < listas.length; l++) {
        for (var i = 0; i < listas[l].length; i++) {
            mayorId = Math.max(mayorId, listas[l][i].id);
        }
    }
    datos.siguienteId = Math.max(datos.siguienteId, mayorId + 1);

    guardarDatos();
    terminar(alTerminar);
}


/* ---------- Importar catálogo ----------
   filas = [ { familia, tipo, medida, color, nombreColor }, ... ]
   Añade a "conjunto" lo que falte, sin repetir lo que ya exista
   (comparando sin mayúsculas ni tildes). No borra nada.
   Devuelve cuántas cosas nuevas ha creado.
   Se usa dos veces: primero sobre una copia de los datos, para
   enseñar el resumen antes de importar, y después sobre los de verdad. */

function importarFilasEn(conjunto, filas) {
    var resumen = { familias: 0, tipos: 0, articulos: 0, codigos: 0 };

    // Busca en una lista un elemento por su nombre (y opcionalmente por otro campo)
    function buscarPorNombre(lista, nombre, campo, valor) {
        for (var i = 0; i < lista.length; i++) {
            var mismoNombre = compararTextos(lista[i].nombre, nombre) === 0;
            if (mismoNombre && (campo === undefined || lista[i][campo] === valor)) {
                return lista[i];
            }
        }
        return null;
    }

    function siguienteId() {
        var id = conjunto.siguienteId;
        conjunto.siguienteId = conjunto.siguienteId + 1;
        return id;
    }

    function existeEn(idProducto, medida, color) {
        for (var i = 0; i < conjunto.articulos.length; i++) {
            var articulo = conjunto.articulos[i];
            if (articulo.idProducto === idProducto &&
                compararTextos(articulo.medida, medida) === 0 &&
                compararTextos(articulo.color, color) === 0) {
                return true;
            }
        }
        return false;
    }

    for (var f = 0; f < filas.length; f++) {
        var fila = filas[f];

        var familia = buscarPorNombre(conjunto.familias, fila.familia);
        if (familia === null) {
            familia = { id: siguienteId(), nombre: fila.familia, codigosColor: {} };
            conjunto.familias.push(familia);
            resumen.familias++;
        }

        var tipo = buscarPorNombre(conjunto.productos, fila.tipo, 'idFamilia', familia.id);
        if (tipo === null) {
            tipo = { id: siguienteId(), idFamilia: familia.id, nombre: fila.tipo };
            conjunto.productos.push(tipo);
            resumen.tipos++;
        }

        if (!existeEn(tipo.id, fila.medida, fila.color)) {
            conjunto.articulos.push({
                id: siguienteId(), idProducto: tipo.id, medida: fila.medida, color: fila.color,
                cantidad: null, cantidadAnterior: null, recontar: 0, nota: ''
            });
            resumen.articulos++;
        }

        // Si la fila trae el nombre del color, el color se guarda como código (701 = Negro)
        if (fila.color !== '' && fila.nombreColor !== '' &&
            familia.codigosColor[fila.color] !== fila.nombreColor) {
            if (familia.codigosColor[fila.color] === undefined) {
                resumen.codigos++;
            }
            familia.codigosColor[fila.color] = fila.nombreColor;
        }
    }
    return resumen;
}

// Lo que pasaría si se importan estas filas (sin cambiar nada todavía)
function calcularImportacion(filas) {
    var copia = JSON.parse(JSON.stringify(datos));
    return importarFilasEn(copia, filas);
}

// Importa de verdad y guarda
function importarCatalogo(filas, alTerminar) {
    var resumen = importarFilasEn(datos, filas);
    guardarDatos();
    terminar(alTerminar, resumen);
}


/* ---------- Tamaño de letra (de este aparato) ----------
   "normal", "grande" o "muy-grande"                              */

function obtenerTamanoLetra() {
    if (!datos.ajustes.tamanoLetra) {
        return 'normal';
    }
    return datos.ajustes.tamanoLetra;
}

function cambiarTamanoLetra(tamano) {
    datos.ajustes.tamanoLetra = tamano;
    guardarDatos();
}


/* ---------- Código del encargado ---------- */

function comprobarCodigo(codigo) {
    return codigo === datos.ajustes.codigoEncargado;
}

function cambiarCodigoEncargado(codigoNuevo, alTerminar) {
    datos.ajustes.codigoEncargado = codigoNuevo;
    guardarDatos();
    terminar(alTerminar);
}


/* ---------- Códigos de color (cada familia tiene los suyos) ---------- */

function ponerCodigoColor(idFamilia, codigo, nombreColor, alTerminar) {
    buscarFamilia(idFamilia).codigosColor[codigo] = nombreColor;
    guardarDatos();
    terminar(alTerminar);
}

function quitarCodigoColor(idFamilia, codigo, alTerminar) {
    delete buscarFamilia(idFamilia).codigosColor[codigo];
    guardarDatos();
    terminar(alTerminar);
}

// Lista ordenada: [ { codigo: '501', nombre: 'Rojo' }, ... ]
function obtenerCodigosColor(idFamilia) {
    var familia = buscarFamilia(idFamilia);
    var lista = [];
    if (familia === null) {
        return lista;
    }
    for (var codigo in familia.codigosColor) {
        lista.push({ codigo: codigo, nombre: familia.codigosColor[codigo] });
    }
    lista.sort(function (a, b) {
        return compararTextos(a.codigo, b.codigo);
    });
    return lista;
}

// Si el color es un código conocido en esa familia, devuelve su nombre.
// Si no, devuelve null.  traducirColor(1, '701') -> 'Negro'
function traducirColor(idFamilia, color) {
    var familia = buscarFamilia(idFamilia);
    var codigo = color.trim();
    if (familia !== null && codigo !== '' && familia.codigosColor[codigo]) {
        return familia.codigosColor[codigo];
    }
    return null;
}

// Texto completo para hojas y Excel: "701 · Negro", o el color tal cual
function describirColor(idFamilia, color) {
    var nombre = traducirColor(idFamilia, color);
    if (nombre === null) {
        return color;
    }
    return color + ' · ' + nombre;
}


/* ---------- Fecha de la última copia de seguridad ---------- */

function registrarCopiaHecha() {
    datos.ajustes.fechaUltimaCopia = Date.now();
    guardarDatos();
}

// Días que han pasado desde la última copia (null si nunca se ha hecho)
function diasDesdeUltimaCopia() {
    if (datos.ajustes.fechaUltimaCopia === null) {
        return null;
    }
    var milisegundosDia = 24 * 60 * 60 * 1000;
    return Math.floor((Date.now() - datos.ajustes.fechaUltimaCopia) / milisegundosDia);
}
