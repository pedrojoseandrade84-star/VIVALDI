#!/bin/bash
# Corre todas las pruebas con base de datos, cada una sobre una base limpia.
# Requiere PostgreSQL de prueba (/var/tmp/vvpg, puerto 5544) y el servidor de prueba: node base-de-datos/mock.js
D=$(cd "$(dirname "$0")" && pwd); H=$(cd "$D/../../entregables/software" && pwd)/planicie-herramienta-final.html
cd "$D"; bash base-de-datos/preparar.sh || exit 1; total=0; malas=0
for t in base-de-datos/tsync.js base-de-datos/tlead.js base-de-datos/tasesor.js base-de-datos/tgestion.js base-de-datos/tcrm.js base-de-datos/tborrar.js base-de-datos/twhatsapp.mjs base-de-datos/tportal.js base-de-datos/texplorador.js base-de-datos/tconectar.js base-de-datos/tconector.mjs base-de-datos/tconector2.mjs base-de-datos/tconector_ui.mjs base-de-datos/tmarketing.js base-de-datos/tasistente.mjs base-de-datos/tpipeline.js base-de-datos/tfirma.js base-de-datos/tprivacidad.mjs base-de-datos/tcrmplus.js base-de-datos/tventas.js base-de-datos/tpaquete.js base-de-datos/tbuscador.js base-de-datos/tplano.js base-de-datos/treglas.mjs base-de-datos/tnube.js base-de-datos/tclave.js base-de-datos/tcobro.js base-de-datos/tcampanas.js base-de-datos/ttareas.js base-de-datos/tpalabras.js base-de-datos/tintegraciones.js base-de-datos/tasistentecrm.js base-de-datos/tvivaldito.mjs base-de-datos/tvivaldito_ui.js base-de-datos/tdatosreales.js base-de-datos/tempresa.js base-de-datos/tusuarios.js landings/tform.js landings/tasistente_web.js landings/tshowroom.js landings/tpixel.js landings/tlive.js landings/tseguridad.js; do
  bash base-de-datos/reiniciar.sh > /dev/null 2>&1
  out=$(timeout 900 node --experimental-strip-types --no-warnings "$t" "$H" 2>&1); ok=$(grep -c "^OK" <<< "$out"); bad=$(grep -c "^FAIL" <<< "$out")
  if [ "$ok" = "0" ] && [ "$bad" = "0" ]; then bad=1; fi
  printf "%-28s %3s OK  %s FAIL\n" "$t" "$ok" "$bad"; grep "^FAIL" <<< "$out" | cut -c1-160; [ "$ok" = "0" ] && tail -3 <<< "$out"
  total=$((total + ok)); malas=$((malas + bad))
done
echo "TOTAL: $total OK, $malas FAIL"
