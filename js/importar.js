/* ============================================================
   importar.js
   Importar el catálogo (familias, tipos, medidas, colores y
   códigos de color) desde una hoja de Excel guardada como CSV.

   Columnas de la hoja (el orden da igual, la primera fila son
   los títulos):
     Familia | Tipo | Medida | Color | Nombre del color
   - Familia y Tipo son obligatorios.
   - Medida y Color pueden ir vacíos.
   - "Nombre del color" es para colores con código: si en Color
     pones 701 y aquí Negro, se guarda que 701 = Negro.

   Se añade lo que falte; lo que ya existe no se repite ni se borra.
   ============================================================ */

var COLUMNAS_CATALOGO = ['Familia', 'Tipo', 'Medida', 'Color', 'Nombre del color'];
var filasPendientesImportar = [];


/* ---------- Plantilla para rellenar en Excel ---------- */

// Si ya hay catálogo, la plantilla lo lleva dentro (para ampliarlo).
// Si no, lleva unas filas de ejemplo.
function descargarPlantillaCatalogo() {
    var lineas = [filaCsv(COLUMNAS_CATALOGO)];

    if (datos.articulos.length === 0) {
        lineas.push(filaCsv(['Cremalleras', 'Normales', '12cm', '701', 'Negro']));
        lineas.push(filaCsv(['Cremalleras', 'Normales', '12cm', '501', 'Rojo']));
        lineas.push(filaCsv(['Cremalleras', 'Invisibles', '20cm', 'Blanco', '']));
        lineas.push(filaCsv(['Bies', 'Raso', '2cm', 'Marino', '']));
        lineas.push(filaCsv(['Botones', 'Nácar', '', '', '']));
    } else {
        for (var i = 0; i < datos.familias.length; i++) {
            var familia = datos.familias[i];
            var articulos = obtenerArticulosDeFamilia(familia.id);
            for (var j = 0; j < articulos.length; j++) {
                var producto = buscarProducto(articulos[j].idProducto);
                var nombreColor = traducirColor(familia.id, articulos[j].color);
                if (nombreColor === null) {
                    nombreColor = '';
                }
                lineas.push(filaCsv([familia.nombre, producto.nombre, articulos[j].medida,
                    articulos[j].color, nombreColor]));
            }
        }
    }

    var contenido = '﻿' + lineas.join('\r\n');
    descargarArchivo('catalogo-' + fechaHoy() + '.csv', contenido, 'text/csv;charset=utf-8');
}


/* ---------- Leer el archivo ---------- */

// Excel en español puede guardar el CSV en UTF-8 o en "ANSI" (windows-1252).
// Probamos UTF-8 y, si da error, lo leemos como windows-1252 para no
// perder las tildes ni la ñ.
function leerArchivoTexto(archivo, alTerminar) {
    var lector = new FileReader();
    lector.onload = function () {
        var bytes = new Uint8Array(lector.result);
        var texto;
        try {
            texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch (error) {
            texto = new TextDecoder('windows-1252').decode(bytes);
        }
        // Quitar la marca invisible del principio (BOM) si la hay
        if (texto.charAt(0) === '﻿') {
            texto = texto.substring(1);
        }
        alTerminar(texto);
    };
    lector.readAsArrayBuffer(archivo);
}

// Convierte el texto CSV en filas de celdas.
// Respeta las comillas: "Cremallera; metálica" es una sola celda.
function separarCsv(texto, separador) {
    var filas = [];
    var fila = [];
    var celda = '';
    var entreComillas = false;

    for (var i = 0; i < texto.length; i++) {
        var letra = texto.charAt(i);

        if (entreComillas) {
            if (letra === '"' && texto.charAt(i + 1) === '"') {
                celda += '"';          // "" dentro de comillas = una comilla
                i++;
            } else if (letra === '"') {
                entreComillas = false;
            } else {
                celda += letra;
            }
        } else if (letra === '"') {
            entreComillas = true;
        } else if (letra === separador) {
            fila.push(celda);
            celda = '';
        } else if (letra === '\n' || letra === '\r') {
            if (letra === '\r' && texto.charAt(i + 1) === '\n') {
                i++;
            }
            fila.push(celda);
            filas.push(fila);
            fila = [];
            celda = '';
        } else {
            celda += letra;
        }
    }
    if (celda !== '' || fila.length > 0) {
        fila.push(celda);
        filas.push(fila);
    }
    return filas;
}

// Excel en español separa con ";" y en inglés con ",".
// Miramos cuál aparece en la primera línea.
function detectarSeparador(texto) {
    var primeraLinea = texto.split(/\r?\n/)[0];
    if (primeraLinea.indexOf(';') !== -1) {
        return ';';
    }
    return ',';
}


/* ---------- Interpretar las filas ---------- */

// Qué columna es cada cosa, mirando los títulos de la primera fila
function buscarColumnas(titulos) {
    var columnas = { familia: -1, tipo: -1, medida: -1, color: -1, nombreColor: -1 };
    for (var i = 0; i < titulos.length; i++) {
        var titulo = normalizarNombreColor(titulos[i]);   // minúsculas y sin tildes
        if (titulo === 'familia') {
            columnas.familia = i;
        } else if (titulo === 'tipo' || titulo === 'producto') {
            columnas.tipo = i;
        } else if (titulo === 'medida') {
            columnas.medida = i;
        } else if (titulo === 'color') {
            columnas.color = i;
        } else if (titulo === 'nombre del color' || titulo === 'nombre color') {
            columnas.nombreColor = i;
        }
    }
    return columnas;
}

function leerCelda(fila, posicion) {
    if (posicion === -1 || posicion >= fila.length) {
        return '';
    }
    return fila[posicion].trim();
}

// Devuelve { filas: [...válidas...], errores: ['Fila 5: falta la familia', ...] }
function interpretarCatalogo(texto) {
    var tabla = separarCsv(texto, detectarSeparador(texto));
    var resultado = { filas: [], errores: [] };

    if (tabla.length === 0) {
        resultado.errores.push('El archivo está vacío.');
        return resultado;
    }

    var columnas = buscarColumnas(tabla[0]);
    if (columnas.familia === -1 || columnas.tipo === -1) {
        resultado.errores.push('La primera fila tiene que tener los títulos, al menos "Familia" y "Tipo".');
        return resultado;
    }

    for (var i = 1; i < tabla.length; i++) {
        var fila = {
            familia: leerCelda(tabla[i], columnas.familia),
            tipo: leerCelda(tabla[i], columnas.tipo),
            medida: leerCelda(tabla[i], columnas.medida),
            color: leerCelda(tabla[i], columnas.color),
            nombreColor: leerCelda(tabla[i], columnas.nombreColor)
        };
        var numeroFila = i + 1;     // como en Excel: la 1 son los títulos

        var vacia = fila.familia === '' && fila.tipo === '' && fila.medida === '' && fila.color === '';
        if (vacia) {
            continue;
        }
        if (fila.familia === '') {
            resultado.errores.push('Fila ' + numeroFila + ': falta la familia.');
        } else if (fila.tipo === '') {
            resultado.errores.push('Fila ' + numeroFila + ': falta el tipo.');
        } else {
            resultado.filas.push(fila);
        }
    }
    return resultado;
}


/* ---------- Pantalla: resumen y confirmación ---------- */

function prepararImportacion(archivo) {
    leerArchivoTexto(archivo, function (texto) {
        var resultado = interpretarCatalogo(texto);
        filasPendientesImportar = resultado.filas;
        pintarResumenImportacion(resultado);
    });
}

function pintarResumenImportacion(resultado) {
    var html = '';

    if (resultado.filas.length > 0) {
        var resumen = calcularImportacion(resultado.filas);
        var algoNuevo = resumen.familias + resumen.tipos + resumen.articulos + resumen.codigos > 0;

        html += '<p><strong>' + escribirCantidad(resultado.filas.length, 'fila leída', 'filas leídas') + '.</strong> Se van a añadir:</p>';
        html += '<ul class="lista-importar">';
        html += '<li>' + escribirCantidad(resumen.familias, 'familia nueva', 'familias nuevas') + '</li>';
        html += '<li>' + escribirCantidad(resumen.tipos, 'tipo nuevo', 'tipos nuevos') + '</li>';
        html += '<li>' + escribirCantidad(resumen.articulos, 'artículo nuevo', 'artículos nuevos') + ' (medida + color)</li>';
        html += '<li>' + escribirCantidad(resumen.codigos, 'código de color nuevo', 'códigos de color nuevos') + '</li>';
        html += '</ul>';

        if (algoNuevo) {
            html += '<div class="fila-botones">';
            html += '<button type="button" id="botonConfirmarImportar" class="boton boton-aceptar">Importar</button>';
            html += '<button type="button" id="botonCancelarImportar" class="boton">Cancelar</button>';
            html += '</div>';
        } else {
            html += '<p class="ayuda">Todo lo que hay en el archivo ya estaba en la app. No hay nada que añadir.</p>';
        }
    }

    if (resultado.errores.length > 0) {
        html += '<div class="errores-importar">';
        html += '<p><strong>' + escribirCantidad(resultado.errores.length, 'fila no se importará', 'filas no se importarán') + ':</strong></p>';
        // Enseñamos como mucho 10 para no llenar la pantalla
        for (var i = 0; i < resultado.errores.length && i < 10; i++) {
            html += '<div>' + escaparHtml(resultado.errores[i]) + '</div>';
        }
        if (resultado.errores.length > 10) {
            html += '<div>... y ' + (resultado.errores.length - 10) + ' más.</div>';
        }
        html += '</div>';
    }

    $('#resumenImportar').html(html).show();
}

function confirmarImportacion() {
    importarCatalogo(filasPendientesImportar, function (resumen) {
        filasPendientesImportar = [];
        $('#resumenImportar').html(
            '<p class="importacion-hecha">&#10003; Importado: ' +
            escribirCantidad(resumen.familias, 'familia', 'familias') + ', ' +
            escribirCantidad(resumen.tipos, 'tipo', 'tipos') + ', ' +
            escribirCantidad(resumen.articulos, 'artículo', 'artículos') + ' y ' +
            escribirCantidad(resumen.codigos, 'código de color', 'códigos de color') + ' nuevos.</p>'
        );
    });
}

function cancelarImportacion() {
    filasPendientesImportar = [];
    $('#resumenImportar').html('').hide();
}


/* ---------- Eventos ---------- */

function prepararEventosImportar() {
    $('#botonPlantillaCatalogo').on('click', descargarPlantillaCatalogo);

    $('#campoArchivoCatalogo').on('change', function () {
        var archivo = this.files[0];
        if (archivo) {
            prepararImportacion(archivo);
        }
        $(this).val('');    // para poder elegir el mismo archivo otra vez
    });

    $('#resumenImportar').on('click', '#botonConfirmarImportar', confirmarImportacion);
    $('#resumenImportar').on('click', '#botonCancelarImportar', cancelarImportacion);
}
