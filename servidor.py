from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Timer
import errno
import webbrowser


def ejecutar():
    parser = ArgumentParser(description="Servidor local de DaT Un Break")
    parser.add_argument("--puerto", type=int, default=8000)
    parser.add_argument("--sin-navegador", action="store_true")
    opciones = parser.parse_args()

    carpeta = Path(__file__).resolve().parent / "dist"
    if not (carpeta / "index.html").is_file():
        parser.exit(1, "Extrae todos los archivos del ZIP antes de abrir la demo.\n")

    manejador = partial(SimpleHTTPRequestHandler, directory=str(carpeta))
    direccion = "127.0.0.1"
    servidor = None
    for puerto in range(opciones.puerto, opciones.puerto + 10):
        try:
            servidor = ThreadingHTTPServer((direccion, puerto), manejador)
            break
        except OSError as error:
            if error.errno != errno.EADDRINUSE and getattr(error, "winerror", None) != 10048:
                raise
    if servidor is None:
        parser.exit(1, "Los puertos de la demo ya estan ocupados.\n")

    url = f"http://{direccion}:{servidor.server_port}/"
    print(f"DaT Un Break: {url}", flush=True)
    print("Deja esta ventana abierta mientras usas la demo.", flush=True)
    if not opciones.sin_navegador:
        navegador = Timer(0.2, webbrowser.open, args=(url,))
        navegador.daemon = True
        navegador.start()

    with servidor:
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    ejecutar()
