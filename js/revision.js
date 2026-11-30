/* ============================================================
   revision.js
   Pantallas del encargado para seguir y revisar el inventario:
     - Panel de progreso: cuánto falta por familia y por tipo
       (se actualiza solo con lo que cuentan las demás tablets)
     - Revisar diferencias: artículos que han cambiado mucho
       respecto al inventario anterior, para marcarlos y recontarlos
   ============================================================ */


/* ---------- Texto "⚠ 3 por recontar" (vacío si no hay ninguno) ---------- */

function htmlMarcaRecontar(listaArticulos) {
    var total = contarPorRecontar(listaArticulos);
    if (total === 0) {
        return '';
    }
    return '<span class="marca-recontar">&#9888; ' + total + ' por recontar</span>';
}

// "Cremalleras › Normales › 12cm · 701 · Negro"
function describirArticulo(articulo) {
    var producto = buscarProducto(articulo.idProducto);
    var familia = buscarFamilia(producto.idFamilia);
    var texto = familia.nombre + ' › ' + producto.nombre;
    if (articulo.medida !== '') {
        texto += ' › ' + articulo.medida;
    }
    if (articulo.color !== '') {
        texto += ' · ' + describirColor(familia.id, articulo.color);
    }
    return texto;
}

function porcentaje(progreso) {
    if (progreso.total === 0) {
        return 0;
    }
    return Math.round(progreso.contados * 100 / progreso.total);
}


/* ============================================================
   PANEL DE PROGRESO
   ============================================================ */

function mostrarPanel() {
    pintarPanel();
    cambiarPantalla('pantallaPanel', 'Progreso del inventario');
}

function pintarPanel() {
    var progresoTotal = calcularProgreso(datos.articulos);
    var html = '';

    // Resumen de todo el inventario
    html += '<div class="panel-total">';
    html += '<div class="panel-total-numero">' + porcentaje(progresoTotal) + '%</div>';
    html += '<div class="panel-total-texto">' + progresoTotal.contados + ' de ' + progresoTotal.total + ' artículos contados</div>';
    html += htmlProgreso(progresoTotal);
    html += htmlMarcaRecontar(datos.articulos);
    html += '</div>';

    if (datos.familias.length === 0) {
        html += '<p class="vacio">Todavía no hay familias.</p>';
    }

    // Cada familia con sus tipos
    for (var i = 0; i < datos.familias.length; i++) {
        var familia = datos.familias[i];
        var articulosFamilia = obtenerArticulosDeFamilia(familia.id);
        var progresoFamilia = calcularProgreso(articulosFamilia);

        html += '<div class="panel-familia">';
        html += '<h3 class="panel-familia-titulo">' + escaparHtml(familia.nombre);
        html += ' <small>' + porcentaje(progresoFamilia) + '%</small></h3>';

        var productos = obtenerProductosDeFamilia(familia.id);
        if (productos.length === 0) {
            html += '<p class="ayuda">Sin tipos.</p>';
        }
        for (var j = 0; j < productos.length; j++) {
            var articulosTipo = obtenerArticulosDeProducto(productos[j].id);
            var progresoTipo = calcularProgreso(articulosTipo);

            // Al tocar un tipo se va directamente a él
            html += '<button type="button" class="panel-tipo" data-id="' + productos[j].id + '">';
            html += '<span class="panel-tipo-nombre">' + escaparHtml(productos[j].nombre) + '</span>';
            html += '<span class="panel-tipo-progreso">' + htmlProgreso(progresoTipo) + '</span>';
            html += htmlMarcaRecontar(articulosTipo);
            html += '</button>';
        }
        html += '</div>';
    }

    $('#contenidoPanel').html(html);
}


/* ============================================================
   REVISAR DIFERENCIAS
   ============================================================ */

function mostrarDiferencias() {
    pintarDiferencias();
    cambiarPantalla('pantallaDiferencias', 'Revisar diferencias');
}

function leerDiferenciaMinima() {
    var numero = parseInt($('#campoDiferenciaMinima').val(), 10);
    if (isNaN(numero) || numero < 1) {
        numero = 1;
    }
    return numero;
}

// Artículos contados ahora y antes cuya diferencia es al menos "minimo",
// de mayor a menor diferencia
function obtenerDiferencias(minimo) {
    var lista = datos.articulos.filter(function (articulo) {
        if (articulo.cantidad === null || articulo.cantidadAnterior === null) {
            return false;
        }
        return Math.abs(articulo.cantidad - articulo.cantidadAnterior) >= minimo;
    });
    lista.sort(function (a, b) {
        return Math.abs(b.cantidad - b.cantidadAnterior) - Math.abs(a.cantidad - a.cantidadAnterior);
    });
    return lista;
}

function hayInventarioAnterior() {
    for (var i = 0; i < datos.articulos.length; i++) {
        if (datos.articulos[i].cantidadAnterior !== null) {
            return true;
        }
    }
    return false;
}

function htmlFilaDiferencia(articulo) {
    var html = '<div class="fila-diferencia" data-id="' + articulo.id + '">';
    html += '<div class="diferencia-texto">';
    html += '<div class="diferencia-articulo">' + escaparHtml(describirArticulo(articulo)) + '</div>';

    if (articulo.cantidad !== null && articulo.cantidadAnterior !== null) {
        var diferencia = articulo.cantidad - articulo.cantidadAnterior;
        var signo = '';
        if (diferencia > 0) {
            signo = '+';
        }
        html += '<div class="diferencia-numeros">Antes ' + articulo.cantidadAnterior +
                ' &rarr; ahora ' + articulo.cantidad +
                ' <strong>(' + signo + diferencia + ')</strong></div>';
    } else if (articulo.cantidad === null) {
        html += '<div class="diferencia-numeros">Sin contar todavía</div>';
    }
    if (obtenerNota(articulo) !== '') {
        html += '<div class="nota-articulo">&#9998; ' + escaparHtml(obtenerNota(articulo)) + '</div>';
    }
    html += '</div>';

    if (estaPorRecontar(articulo)) {
        html += '<button type="button" class="boton boton-quitar-marca">&#10003; Marcado &middot; Quitar</button>';
    } else {
        html += '<button type="button" class="boton boton-principal boton-marcar">Recontar</button>';
    }
    html += '</div>';
    return html;
}

function pintarDiferencias() {
    var html = '';

    // Lo que ya está marcado para recontar
    var marcados = obtenerArticulosPorRecontar();
    html += '<div class="bloque-herramienta">';
    html += '<h3>Marcados para recontar (' + marcados.length + ')</h3>';
    if (marcados.length === 0) {
        html += '<p class="ayuda">Ninguno. Al contar un artículo marcado, la marca se quita sola.</p>';
    } else {
        html += '<p class="ayuda">Al contar un artículo marcado, la marca se quita sola.</p>';
        for (var i = 0; i < marcados.length; i++) {
            html += htmlFilaDiferencia(marcados[i]);
        }
        html += '<button type="button" id="botonQuitarTodasMarcas" class="boton">Quitar todas las marcas</button>';
    }
    html += '</div>';

    // Diferencias con el inventario anterior
    html += '<div class="bloque-herramienta">';
    html += '<h3>Diferencias con el inventario anterior</h3>';
    if (!hayInventarioAnterior()) {
        html += '<p class="ayuda">Todavía no hay un inventario anterior con el que comparar. ' +
                'Las diferencias aparecerán después de "Empezar inventario nuevo".</p>';
    } else {
        var diferencias = obtenerDiferencias(leerDiferenciaMinima());
        if (diferencias.length === 0) {
            html += '<p class="ayuda">Ningún artículo contado tiene esa diferencia.</p>';
        } else {
            html += '<p class="ayuda">' + escribirCantidad(diferencias.length, 'artículo', 'artículos') +
                    ', de mayor a menor diferencia.</p>';
            for (var j = 0; j < diferencias.length; j++) {
                html += htmlFilaDiferencia(diferencias[j]);
            }
            html += '<button type="button" id="botonMarcarTodasDiferencias" class="boton boton-principal">Marcar todos para recontar</button>';
        }
    }
    html += '</div>';

    $('#contenidoDiferencias').html(html);
}


/* ============================================================
   EVENTOS
   ============================================================ */

function prepararEventosRevision() {
    $('#botonAbrirPanel').on('click', mostrarPanel);
    $('#botonAbrirDiferencias').on('click', mostrarDiferencias);

    $('#contenidoPanel').on('click', '.panel-tipo', function () {
        mostrarProducto($(this).data('id'));
    });

    $('#campoDiferenciaMinima').on('change keyup', pintarDiferencias);

    $('#contenidoDiferencias').on('click', '.boton-marcar', function () {
        var id = $(this).closest('.fila-diferencia').data('id');
        marcarRecontar([id], true, pintarDiferencias);
    });

    $('#contenidoDiferencias').on('click', '.boton-quitar-marca', function () {
        var id = $(this).closest('.fila-diferencia').data('id');
        marcarRecontar([id], false, pintarDiferencias);
    });

    $('#contenidoDiferencias').on('click', '#botonMarcarTodasDiferencias', function () {
        var ids = obtenerDiferencias(leerDiferenciaMinima()).map(function (articulo) {
            return articulo.id;
        });
        marcarRecontar(ids, true, pintarDiferencias);
    });

    $('#contenidoDiferencias').on('click', '#botonQuitarTodasMarcas', function () {
        var ids = obtenerArticulosPorRecontar().map(function (articulo) {
            return articulo.id;
        });
        marcarRecontar(ids, false, pintarDiferencias);
    });
}
