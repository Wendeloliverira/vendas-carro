const headers = {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
};

async function fetchApi(url) {
    const resposta = await fetch(url, { headers });

    if (!resposta.ok) {
        throw new Error(`Erro na API FIPE (${resposta.status}): ${resposta.statusText}`);
    }

    return await resposta.json();
}

async function buscarMarcas() {
    return await fetchApi(`${BASE_URL}/v2/cars/brands`);
}

async function buscarModelos(idMarca) {
    return await fetchApi(`${BASE_URL}/v2/cars/brands/${idMarca}/models`);
}

async function buscarAnos(idMarca, idModelo) {
    return await fetchApi(`${BASE_URL}/v2/cars/brands/${idMarca}/models/${idModelo}/years`);
}

async function buscarVeiculo(idMarca, idModelo, ano) {
    return await fetchApi(`${BASE_URL}/v2/cars/brands/${idMarca}/models/${idModelo}/years/${ano}`);
}