# Estimación del costo mensual del asesor virtual 24/7 con la API de Claude (Anthropic).
# Tarifas: lista oficial de Anthropic (USD por millón de tokens), consultada en diciembre de 2026. Revisar antes de presupuestar:
# https://www.anthropic.com/pricing  ·  Diseño y desarrollo: Pedrojose Andrade Paredes
# Uso: python3 costos_claude.py  (imprime las tablas y guarda costos_claude.json para el documento)
import json, os

TARIFAS = {  # entrada, salida, lectura de caché (escritura de caché = 1.25 × entrada, caché de 5 minutos)
    'Claude Opus 5.5 (el que usa hoy el sistema)': dict(id='claude-opus-5-5', ent=4.00, sal=20.00, lee=0.20),
    'Claude Sonnet 5.5': dict(id='claude-sonnet-5-5', ent=2.00, sal=10.00, lee=0.10),
    'Claude Haiku 5.5': dict(id='claude-haiku-5-5', ent=0.10, sal=0.50, lee=0.01),
}
ESCRIBE = 1.25
TC = 3.36  # soles por dólar (el mismo tipo de cambio usado en la referencia de precios de la zona)

# Supuestos (medidos sobre el código del asistente; los tokens de texto en español se estiman a ~3.6 caracteres por token)
S = dict(
    prefijo=3000,        # instrucciones + 6 proyectos + 4 herramientas (se guarda en caché y se comparte entre chats)
    msg_cliente=30,      # mensaje típico del cliente por WhatsApp
    resp=90,             # respuesta visible del asistente (2 a 4 frases)
    contexto=50,         # mensaje de sistema con canal, fecha y nombre (fuera de la caché)
    pensamiento=150,     # razonamiento interno con esfuerzo «low» (se cobra como salida)
    llamada_herr=70,     # pedido de herramienta (consultar lotes, calcular cuota, registrar)
    resultado_herr=200,  # lo que devuelve la herramienta
    p_herr=0.4,          # 4 de cada 10 mensajes usan una herramienta (2 llamadas a la API en ese mensaje)
    turnos=8,            # mensajes del cliente por conversación
    p_cache_hist=0.7,    # el cliente responde dentro de 5 minutos el 70 % de las veces
)
ESCENARIOS = {'Bajo': (300, 0.3), 'Medio': (1000, 0.6), 'Alto': (3000, 0.85)}  # conversaciones al mes, % de veces que las instrucciones ya están en caché


def conversacion(t, p_pref, cache=True):
    """Costo en USD de una conversación típica."""
    usd = 0.0; tok = dict(ent=0, sal=0)
    def cobro(normal=0, escribe=0, lee=0, salida=0):
        nonlocal usd
        if not cache: normal, escribe, lee = normal + escribe + lee, 0, 0
        usd += (normal * t['ent'] + escribe * t['ent'] * ESCRIBE + lee * t['lee'] + salida * t['sal']) / 1e6
        tok['ent'] += normal + escribe + lee; tok['sal'] += salida
    for k in range(1, S['turnos'] + 1):
        hist = (k - 1) * (S['msg_cliente'] + S['resp'])
        nuevo = S['msg_cliente'] + (S['resp'] if k > 1 else 0)
        # instrucciones: leídas de caché o escritas
        pref_lee = S['prefijo'] * (p_pref if k == 1 else 1)
        pref_esc = S['prefijo'] - pref_lee
        # historial: si el cliente contestó a tiempo se relee; si no, se vuelve a escribir
        h_prev = hist - (S['resp'] if k > 1 else 0)
        h_lee = h_prev * S['p_cache_hist']; h_esc = h_prev - h_lee
        cobro(normal=S['contexto'], escribe=pref_esc + h_esc + nuevo, lee=pref_lee + h_lee)
        # salida de la primera llamada
        p = S['p_herr']
        cobro(salida=S['pensamiento'] + p * S['llamada_herr'] + (1 - p) * S['resp'])
        # segunda llamada (solo cuando hubo herramienta): relee todo lo anterior y agrega la herramienta
        base = S['prefijo'] + hist + S['msg_cliente'] + S['contexto']
        extra = S['pensamiento'] + S['llamada_herr'] + S['resultado_herr']
        cobro(lee=p * base, escribe=p * extra)
        cobro(salida=p * (S['pensamiento'] + S['resp']))
    return usd, tok


def tabla():
    out = {'supuestos': S, 'escenarios': {}, 'tc': TC, 'tarifas': TARIFAS}
    for nombre, t in TARIFAS.items():
        filas = {}
        for esc, (n, pp) in ESCENARIOS.items():
            c, tok = conversacion(t, pp); s_c, _ = conversacion(t, pp, cache=False)
            filas[esc] = dict(conversaciones=n, por_conv=c, mes=c * n, mes_soles=c * n * TC, sin_cache=s_c * n,
                              tokens_ent=tok['ent'] * n, tokens_sal=tok['sal'] * n)
        out['escenarios'][nombre] = filas
    # peor caso: el techo diario de cada canal (600 mensajes, web y WhatsApp) alcanzado los 30 días; cada mensaje al doble del promedio
    out['techo'] = {m: 600 * 2 * 30 * conversacion(t, 0.85)[0] / S['turnos'] * 2 for m, t in TARIFAS.items()}
    return out


if __name__ == '__main__':
    r = tabla()
    for m, f in r['escenarios'].items():
        print(m)
        for e, x in f.items():
            print(f"  {e:6} {x['conversaciones']:5} conv  ${x['por_conv']:.4f}/conv  ${x['mes']:8.2f}/mes  S/ {x['mes_soles']:8.2f}  (sin caché ${x['sin_cache']:.2f})  tokens ent {x['tokens_ent']/1e6:.2f}M sal {x['tokens_sal']/1e6:.2f}M")
    print('techo de gasto al mes (600 mensajes/día en web y en WhatsApp):', {m: round(v) for m, v in r['techo'].items()})
    json.dump(r, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'costos_claude.json'), 'w'), ensure_ascii=False, indent=1)
