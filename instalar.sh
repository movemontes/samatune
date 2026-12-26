#!/bin/bash
# Instala ou atualiza o SamaTune:
#   curl -fsSL https://movemontes.github.io/samatune/instalar.sh | bash
# Baixa a versao mais nova e roda o instalador que vem dentro dela.
principal() {
    [ "$(uname)" = Darwin ] || { echo "O SamaTune so funciona no Mac."; return 1; }
    local url="${SAMATUNE_ZIP:-https://github.com/movemontes/samatune/releases/latest/download/SamaTune-Mac.zip}"
    PASTA=$(mktemp -d) || return 1
    trap 'rm -rf "$PASTA"' EXIT
    echo "Baixando o SamaTune (cerca de 30 MB)..."
    if ! curl -fL --progress-bar "$url" -o "$PASTA/samatune.zip"; then
        echo "Nao consegui baixar. Confira a internet e cole a linha de novo."; return 1
    fi
    ditto -x -k "$PASTA/samatune.zip" "$PASTA/pacote" || { echo "O download veio com defeito. Cole a linha de novo."; return 1; }
    local inst
    inst=$(find "$PASTA/pacote" -maxdepth 2 -name "Instalar SamaTune.command" | head -1)
    [ -n "$inst" ] || { echo "Nao achei o instalador dentro do pacote."; return 1; }
    bash "$inst" </dev/null
}
principal
