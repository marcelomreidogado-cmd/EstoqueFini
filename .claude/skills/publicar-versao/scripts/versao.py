#!/usr/bin/env python3
"""Versão do Estoque FINI nos 4 lugares: FINI_BUILD, APP_VERSION, <title> (estoque.html) e v= (index.html).

  versao.py conferir              -> confere se os 4 lugares batem (código 1 se não)
  versao.py subir DESCRICAO       -> próxima versão (V59 -> V60) com a data de hoje e a descrição
                                     ex.: versao.py subir "AJUSTE_CATALOGO"
"""
import datetime, pathlib, re, subprocess, sys

RAIZ = pathlib.Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], cwd=pathlib.Path(__file__).parent, text=True).strip())
EST, IDX = RAIZ / "estoque.html", RAIZ / "index.html"
R_BUILD = re.compile(r'const FINI_BUILD = "(\d{2}/\d{2}/\d{4}) - V(\d+)_([A-Z0-9_]+)";')
R_APP = re.compile(r'const APP_VERSION = "(\d{2}/\d{2}/\d{4}) · V(\d+)_([A-Z0-9_]+)";')
R_TIT = re.compile(r"<title>(.*?) V(\d+)</title>")
R_IDX = re.compile(r'parametros\.set\("v", "(\d+)-([a-z0-9-]+)"\);')


def ler():
    e, i = EST.read_text(encoding="utf-8"), IDX.read_text(encoding="utf-8")
    achados = {"FINI_BUILD": R_BUILD.search(e), "APP_VERSION": R_APP.search(e), "<title>": R_TIT.search(e), "index.html v=": R_IDX.search(i)}
    faltando = [k for k, m in achados.items() if not m]
    if faltando:
        sys.exit(f"Não achei a versão em: {', '.join(faltando)}")
    return e, i, achados


def conferir():
    _, _, a = ler()
    nums = {"FINI_BUILD": a["FINI_BUILD"].group(2), "APP_VERSION": a["APP_VERSION"].group(2), "<title>": a["<title>"].group(2), "index.html v=": a["index.html v="].group(1)}
    erros = []
    if len(set(nums.values())) != 1:
        erros.append("número diferente: " + ", ".join(f"{k}=V{v}" for k, v in nums.items()))
    if a["FINI_BUILD"].group(1, 3) != a["APP_VERSION"].group(1, 3):
        erros.append(f"FINI_BUILD ({a['FINI_BUILD'].group(1)} {a['FINI_BUILD'].group(3)}) ≠ APP_VERSION ({a['APP_VERSION'].group(1)} {a['APP_VERSION'].group(3)})")
    if erros:
        print("VERSÃO INCONSISTENTE: " + "; ".join(erros), file=sys.stderr)
        return 1
    print(f"versão ok: V{nums['FINI_BUILD']}_{a['APP_VERSION'].group(3)} ({a['APP_VERSION'].group(1)})")
    return 0


def subir(descricao):
    desc = re.sub(r"[^A-Z0-9]+", "_", descricao.upper().translate(str.maketrans("ÁÀÂÃÉÊÍÓÔÕÚÇ", "AAAAEEIOOOUC"))).strip("_")
    if not desc:
        sys.exit("Informe uma descrição, ex.: AJUSTE_CATALOGO")
    e, i, a = ler()
    n = int(a["APP_VERSION"].group(2)) + 1
    hoje = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).strftime("%d/%m/%Y")
    e = R_BUILD.sub(f'const FINI_BUILD = "{hoje} - V{n}_{desc}";', e, count=1)
    e = R_APP.sub(f'const APP_VERSION = "{hoje} · V{n}_{desc}";', e, count=1)
    e = R_TIT.sub(lambda m: f"<title>{m.group(1)} V{n}</title>", e, count=1)
    i = R_IDX.sub(f'parametros.set("v", "{n}-{desc.lower().replace("_", "-")}");', i, count=1)
    EST.write_text(e, encoding="utf-8")
    IDX.write_text(i, encoding="utf-8")
    print(f"subiu para V{n}_{desc} ({hoje})")
    return conferir()


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "conferir":
        sys.exit(conferir())
    if len(sys.argv) >= 3 and sys.argv[1] == "subir":
        sys.exit(subir(" ".join(sys.argv[2:])))
    sys.exit(__doc__)
