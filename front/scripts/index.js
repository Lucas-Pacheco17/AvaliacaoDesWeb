const urlBase = 'http://localhost:3000/api/v1';

function mostrarResultado(mensagem) {
    document.getElementById('resultado').textContent = mensagem;
}

function dadosFormulario() {
    return {
        id: document.getElementById('id').value.trim(),
        nome: document.getElementById('nome').value.trim(),
        tipo_movimentacao: document.getElementById('tipo_movimentacao').value,
        quantidade: document.getElementById('quantidade').value.trim(),
        responsavel: document.getElementById('responsavel').value.trim()
    };
}

function enviarRequisicao(url, metodo = 'GET', corpo = null) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(metodo, url, true);
        xhr.timeout = 10000;
        xhr.setRequestHeader('Accept', 'application/json');
        if (corpo !== null) {
            xhr.setRequestHeader('Content-Type', 'application/json');
        }

        xhr.onload = () => {
            let data;
            try {
                data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
            } catch (error) {
                reject(new Error(`A API retornou uma resposta inválida: ${error.message}`));
                return;
            }

            resolve({
                response: { ok: xhr.status >= 200 && xhr.status < 300 },
                data
            });
        };
        xhr.onerror = () => reject(new Error('Não foi possível conectar com a API. Inicie o backend em http://localhost:3000.'));
        xhr.ontimeout = () => reject(new Error('A API demorou para responder. Tente novamente.'));
        xhr.send(corpo === null ? null : JSON.stringify(corpo));
    });
}

async function obterResposta(url, metodo = 'GET', corpo = null) {
    try {
        return await enviarRequisicao(url, metodo, corpo);
    } catch (error) {
        mostrarResultado(error.message);
        return null;
    }
}

async function requisitar(url, metodo, corpo = null) {
    const resultado = await obterResposta(url, metodo, corpo);
    if (!resultado) {
        return false;
    }

    const { response, data } = resultado;
    mostrarResultado(data.message || (response.ok ? 'Operação concluída.' : 'Não foi possível concluir a operação.'));
    return response.ok;
}

async function criar() {
    const produto = dadosFormulario();
    if ([produto.id, produto.tipo_movimentacao, produto.quantidade, produto.responsavel].some(valor => valor === '')) {
        mostrarResultado('Preencha ID, quantidade, responsável e tipo de movimentação.');
        return;
    }

    const sucesso = await requisitar(`${urlBase}/pessoa`, 'POST', produto);

    if (sucesso) await buscarTodos();
}

async function buscarTodos() {
    const resultado = await obterResposta(`${urlBase}/pessoas`);
    if (!resultado) return;

    const { response, data } = resultado;
    if (!response.ok) {
        mostrarResultado(data.message || 'Não foi possível carregar os produtos.');
        return;
    }

    const lista = document.getElementById('listaProdutos');
    lista.replaceChildren();

    if (data.pessoas.length === 0) {
        const item = document.createElement('li');
        item.textContent = 'Nenhum produto cadastrado.';
        lista.appendChild(item);
        return;
    }

    data.pessoas.forEach(produto => {
        const item = document.createElement('li');
        const titulo = document.createElement('strong');
        titulo.textContent = `ID: ${produto.id} | ${produto.nome}`;

        const saldo = document.createElement('p');
        saldo.className = 'saldo-produto';
        saldo.textContent = `Entradas (e): ${produto.entradas} | Saídas (s): ${produto.saidas} | Saldo atual: ${produto.saldo}`;

        item.append(titulo, saldo);

        const historico = document.createElement('ul');
        historico.className = 'historico-movimentacoes';
        (produto.movimentacoes || []).forEach(movimentacao => {
            const registro = document.createElement('li');
            const tipo = movimentacao.tipo_movimentacao === 'e' ? 'Entrada (e)' : 'Saída (s)';
            const data = new Date(movimentacao.data).toLocaleString('pt-BR');
            registro.textContent = `${tipo}: ${movimentacao.quantidade} | Responsável: ${movimentacao.responsavel} | ${data}`;
            historico.appendChild(registro);
        });
        item.appendChild(historico);
        lista.appendChild(item);
    });
}

async function alterar() {
    const produto = dadosFormulario();
    if (!produto.id) {
        mostrarResultado('Informe o ID do produto que deseja alterar.');
        return;
    }

    const atualizacoes = {};
    if (produto.nome) atualizacoes.nome = produto.nome;
    if (produto.responsavel) atualizacoes.responsavel = produto.responsavel;

    if (Object.keys(atualizacoes).length === 0) {
        mostrarResultado('Preencha um nome ou responsável para alterar os dados do produto.');
        return;
    }

    const sucesso = await requisitar(
        `${urlBase}/pessoa/${encodeURIComponent(produto.id)}`,
        'PUT',
        atualizacoes
    );

    if (sucesso) await buscarTodos();
}

async function deletar() {
    const id = document.getElementById('id').value.trim();
    if (!id) {
        mostrarResultado('Informe o ID do produto que deseja deletar.');
        return;
    }

    const sucesso = await requisitar(
        `${urlBase}/pessoa/${encodeURIComponent(id)}`,
        'DELETE'
    );

    if (sucesso) await buscarTodos();
}

document.getElementById('botaoCriar').addEventListener('click', criar);
document.getElementById('botaoBuscar').addEventListener('click', buscarTodos);
document.getElementById('botaoAlterar').addEventListener('click', alterar);
document.getElementById('botaoDeletar').addEventListener('click', deletar);
