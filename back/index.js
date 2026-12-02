import express from 'express';
import db from './repository/index.js';
import cors from 'cors';

const app = express();
const port = 3000;

app.use(express.json());
app.use(cors());

const tiposMovimentacao = ['e', 's'];

function encontrarProduto(id) {
    return db.find(produto => String(produto.id) === String(id));
}

function valorPreenchido(valor) {
    return valor !== undefined && valor !== null && String(valor).trim() !== '';
}

app.post('/api/v1/pessoa', (req, res) => {
    const body = req.body ?? {};
    const id = typeof body.id === 'string' || typeof body.id === 'number'
        ? String(body.id).trim()
        : '';
    const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
    const responsavel = typeof body.responsavel === 'string' ? body.responsavel.trim() : '';
    const tipo_movimentacao = typeof body.tipo_movimentacao === 'string'
        ? body.tipo_movimentacao.trim().toLowerCase()
        : '';
    const quantidade = typeof body.quantidade === 'number' || typeof body.quantidade === 'string'
        ? Number(body.quantidade)
        : NaN;

    if (!id || !responsavel || !Number.isFinite(quantidade) || quantidade <= 0 || !tipo_movimentacao) {
        return res.status(400).send({ message: 'Preencha ID, quantidade, responsável e tipo de movimentação válido.' });
    }

    if (!tiposMovimentacao.includes(tipo_movimentacao)) {
        return res.status(400).send({ message: "Tipo de movimentação inválido. Use 'e' para entrada ou 's' para saída." });
    }

    let produto = encontrarProduto(id);

    if (!produto && tipo_movimentacao === 's') {
        return res.status(400).send({ message: 'Cadastre uma entrada antes de registrar uma saída para este produto.' });
    }

    if (!produto && !nome) {
        return res.status(400).send({ message: 'Informe o nome para cadastrar um produto novo.' });
    }

    if (produto && nome && produto.nome.trim().toLowerCase() !== nome.toLowerCase()) {
        return res.status(409).send({
            message: `O ID ${id} já está cadastrado para "${produto.nome}". Use o mesmo nome para registrar uma movimentação.`
        });
    }

    if (!produto) {
        produto = {
            id,
            nome,
            responsavel,
            entradas: 0,
            saidas: 0,
            saldo: 0,
            movimentacoes: []
        };
        db.push(produto);
    }

    if (tipo_movimentacao === 's' && quantidade > produto.saldo) {
        return res.status(400).send({
            message: `Estoque insuficiente. Saldo atual: ${produto.saldo}; saída solicitada: ${quantidade}.`
        });
    }

    produto.movimentacoes.push({
        tipo_movimentacao,
        quantidade,
        responsavel,
        data: new Date().toISOString()
    });

    if (tipo_movimentacao === 'e') {
        produto.entradas += quantidade;
        produto.saldo += quantidade;
    } else {
        produto.saidas += quantidade;
        produto.saldo -= quantidade;
    }

    produto.responsavel = responsavel;
    const descricao = tipo_movimentacao === 'e' ? 'Entrada' : 'Saída';
    const status = produto.movimentacoes.length === 1 ? 201 : 200;

    return res.status(status).send({
        message: `${descricao} de ${quantidade} registrada. Entradas: ${produto.entradas}; saídas: ${produto.saidas}; saldo: ${produto.saldo}.`,
        produto
    });
});

app.get('/api/v1/pessoas', (req, res) => {
    res.send({ pessoas: db });
});

app.get('/api/v1/pessoa/:id', (req, res) => {
    const produto = encontrarProduto(req.params.id);

    if (!produto) {
        return res.status(404).send({ message: 'Produto não encontrado.' });
    }

    return res.send(produto);
});

app.put('/api/v1/pessoa/:id', (req, res) => {
    const produto = encontrarProduto(req.params.id);

    if (!produto) {
        return res.status(404).send({ message: 'Produto não encontrado.' });
    }

    const body = req.body ?? {};
    const campos = ['nome', 'responsavel'];
    const camposInvalidos = Object.keys(body).filter(campo => !campos.includes(campo));

    if (camposInvalidos.length > 0) {
        return res.status(400).send({
            message: 'Altere apenas nome ou responsável. Para mudar o estoque, registre uma entrada ou saída.'
        });
    }

    const enviados = campos.filter(campo => Object.prototype.hasOwnProperty.call(body, campo));

    if (enviados.length === 0) {
        return res.status(400).send({ message: 'Informe ao menos um dado para alterar.' });
    }

    if (enviados.some(campo => typeof body[campo] !== 'string' || !valorPreenchido(body[campo]))) {
        return res.status(400).send({ message: 'Os dados enviados não podem estar vazios.' });
    }

    for (const campo of enviados) {
        produto[campo] = body[campo].trim();
    }

    return res.send({ message: 'Produto alterado com sucesso!' });
});

app.delete('/api/v1/pessoa/:id', (req, res) => {
    const index = db.findIndex(produto => String(produto.id) === String(req.params.id));

    if (index === -1) {
        return res.status(404).send({ message: 'Produto não encontrado.' });
    }

    db.splice(index, 1);
    return res.send({ message: 'Produto deletado com sucesso!' });
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});
