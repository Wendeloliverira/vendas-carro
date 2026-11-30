/**
 * AutoSys - Sistema de Gestão de Veículos
 * Desenvolvido em Vanilla JS ES6+ com LocalStorage
 */

class AutoSys {
    constructor() {
        this.db = this.initDB();
        this.initNavigation();
        this.initCharts();
        this.initEvents();
        this.initMasks();
        this.updateDashboard();
        this.renderVeiculos();
        this.renderClientes(); 
        this.renderCaixa();    
        this.iniciarFipe();
    }

    initDB() {
        const defaultDB = {
            veiculos: [],
            vendas: [],
            compras: [],
            despesas: [],
            clientes: [], 
            caixa: []
        };
        
        const localDB = localStorage.getItem('autosys_db');
        
        if (localDB) {
            const parsedDB = JSON.parse(localDB);
            return { ...defaultDB, ...parsedDB };
        }
        
        return defaultDB;
    }

    saveDB() {
        localStorage.setItem('autosys_db', JSON.stringify(this.db));
    }

    formatCurrency(value) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
    }

    initNavigation() {
        const links = document.querySelectorAll('.nav-link');
        const views = document.querySelectorAll('.view');
        const sidebarBtn = document.getElementById('toggle-sidebar');
        const sidebar = document.getElementById('sidebar');
        const topbar = document.querySelector('.topbar');

        // Ativa modo dashboard se existir a topbar
        if (topbar) topbar.classList.add('dashboard-mode');

        links.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                links.forEach(l => l.classList.remove('active'));
                views.forEach(v => v.classList.remove('active'));

                link.classList.add('active');
                const targetId = link.getAttribute('data-target');
                const target = document.getElementById(targetId);
                
                if (target) target.classList.add('active');

                // Ajusta barra
                if (topbar) {
                    if (targetId === 'dashboard') {
                        topbar.classList.add('dashboard-mode');
                    } else {
                        topbar.classList.remove('dashboard-mode');
                    }
                }

                // Fecha menu no celular
                if (window.innerWidth <= 768 && sidebar) {
                    sidebar.classList.remove('open');
                }
            });
        });

        if (sidebarBtn && sidebar) {
            sidebarBtn.addEventListener('click', () => {
                if (window.innerWidth <= 768) {
                    sidebar.classList.toggle('open');
                } else {
                    sidebar.classList.toggle('collapsed');
                }
            });
        }
    }

    getMonthlyData() {
        const labels = [];
        const lucro = [];
        const vendasCount = [];
        const now = new Date();

        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const mesLabel = d.toLocaleString('pt-BR', { month: 'short' });
            labels.push(mesLabel.charAt(0).toUpperCase() + mesLabel.slice(1).replace('.', ''));

            const vendasDoMes = this.db.vendas.filter(v => {
                const dv = new Date(v.data);
                return dv.getFullYear() === d.getFullYear() && dv.getMonth() === d.getMonth();
            });

            const lucroMes = vendasDoMes.reduce((acc, v) => acc + (v.valorFinal - v.valorCompra), 0);
            lucro.push(lucroMes);
            vendasCount.push(vendasDoMes.length);
        }

        return { labels, lucro, vendasCount };
    }

    initCharts() {
        Chart.defaults.color = '#94a3b8';
        Chart.defaults.borderColor = '#334155';

        const { labels, lucro, vendasCount } = this.getMonthlyData();
        const semDados = this.db.vendas.length === 0;

        const ctxLucro = document.getElementById('lucroChart');
        if(ctxLucro) {
            this.lucroChart = new Chart(ctxLucro.getContext('2d'), {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Lucro Líquido (R$)',
                        data: lucro,
                        backgroundColor: '#3b82f6',
                        borderRadius: 4
                    }]
                },
                options: {
                    plugins: {
                        subtitle: semDados ? { display: true, text: 'Ainda não há vendas registradas' } : undefined
                    }
                }
            });
        }

        const ctxVendas = document.getElementById('vendasChart');
        if(ctxVendas) {
            this.vendasChart = new Chart(ctxVendas.getContext('2d'), {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Quantidade de Vendas',
                        data: vendasCount,
                        borderColor: '#10b981',
                        tension: 0.4
                    }]
                }
            });
        }
    }

    updateCharts() {
        if (this.lucroChart && this.vendasChart) {
            const { labels, lucro, vendasCount } = this.getMonthlyData();
            this.lucroChart.data.labels = labels;
            this.lucroChart.data.datasets[0].data = lucro;
            this.lucroChart.update();

            this.vendasChart.data.labels = labels;
            this.vendasChart.data.datasets[0].data = vendasCount;
            this.vendasChart.update();
        }
    }

    openModal(id) {
        document.getElementById(id).style.display = 'flex';
    }

    closeModal(id) {
        document.getElementById(id).style.display = 'none';

        if (id === 'modal-veiculo') {
            document.getElementById('form-veiculo').reset();
            document.getElementById('v-modelo').innerHTML = '<option value="">Selecione a marca</option>';
            document.getElementById('v-ano').innerHTML = '<option value="">Selecione o modelo</option>';
            document.getElementById('v-marca').value = "";
        }
        if (id === 'modal-editar') {
            document.getElementById('form-editar').reset();
            document.getElementById('e-valor-final-group').style.display = 'none';
            const clienteGroup = document.getElementById('e-cliente-group');
            if(clienteGroup) clienteGroup.style.display = 'none';
        }
        if (id === 'modal-caixa') document.getElementById('form-caixa').reset();
        if (id === 'modal-cliente') document.getElementById('form-cliente').reset();
    }

    initEvents() {
        const formVeiculo = document.getElementById('form-veiculo');
        if(formVeiculo) formVeiculo.addEventListener('submit', e => { e.preventDefault(); this.addVeiculo(); });

        const searchVeiculo = document.getElementById('search-veiculo');
        if(searchVeiculo) searchVeiculo.addEventListener('input', e => this.renderVeiculos(e.target.value));

        const formEditar = document.getElementById('form-editar');
        if(formEditar) formEditar.addEventListener('submit', e => { e.preventDefault(); this.salvarEdicao(); });

        const statusEditar = document.getElementById('e-status');
        if(statusEditar) {
            statusEditar.addEventListener('change', e => {
                const isVendido = e.target.value === 'Vendido';
                document.getElementById('e-valor-final-group').style.display = isVendido ? 'block' : 'none';
                const clienteGroup = document.getElementById('e-cliente-group');
                if (clienteGroup) clienteGroup.style.display = isVendido ? 'block' : 'none';
            });
        }

        const formCaixa = document.getElementById('form-caixa');
        if(formCaixa) formCaixa.addEventListener('submit', e => { e.preventDefault(); this.addTransacao(); });

        const formCliente = document.getElementById('form-cliente');
        if(formCliente) formCliente.addEventListener('submit', e => { e.preventDefault(); this.addCliente(); });

        const formDocumentos = document.getElementById('form-documentos');
        if (formDocumentos) formDocumentos.addEventListener('submit', e => { e.preventDefault(); this.salvarDocumentos(); });
    }

    initMasks() {
        // CPF/CNPJ: aceita somente números e aplica a formatação correspondente.
        const campoCPF = document.getElementById('cli-cpf');
        if (campoCPF) {
            campoCPF.addEventListener('input', function () {
                let numeros = this.value.replace(/\D/g, '').slice(0, 14);

                if (numeros.length <= 11) {
                    numeros = numeros
                        .replace(/^(\d{3})(\d)/, '$1.$2')
                        .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
                        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
                } else {
                    numeros = numeros
                        .replace(/^(\d{2})(\d)/, '$1.$2')
                        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
                        .replace(/\.(\d{3})(\d)/, '.$1/$2')
                        .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
                }

                this.value = numeros;
            });
        }

        // Telefone: formata números fixos (10 dígitos) e celulares (11 dígitos).
        const campoTelefone = document.getElementById('cli-telefone');
        if (campoTelefone) {
            campoTelefone.addEventListener('input', function () {
                const numeros = this.value.replace(/\D/g, '').slice(0, 11);
                let formatado = numeros;

                if (numeros.length > 2) {
                    const ddd = numeros.slice(0, 2);
                    const restante = numeros.slice(2);
                    const tamanhoPrefixo = numeros.length > 10 ? 5 : 4;

                    if (restante.length > tamanhoPrefixo) {
                        formatado = `(${ddd}) ${restante.slice(0, tamanhoPrefixo)}-${restante.slice(tamanhoPrefixo)}`;
                    } else {
                        formatado = `(${ddd}) ${restante}`;
                    }
                } else if (numeros.length > 0) {
                    formatado = `(${numeros}`;
                }

                this.value = formatado;
            });
        }

        // Placas: remove espaços/símbolos, converte para maiúsculas e limita a 7 caracteres.
        ['v-placa', 'e-placa'].forEach(id => {
            const campoPlaca = document.getElementById(id);
            if (campoPlaca) {
                campoPlaca.addEventListener('input', function () {
                    this.value = this.value
                        .replace(/[^a-zA-Z0-9]/g, '')
                        .toUpperCase()
                        .slice(0, 7);
                });
            }
        });
    }

    // Banco separado (IndexedDB) para armazenar os PDFs sem sobrecarregar o LocalStorage.
    abrirBancoDocumentos() {
        return new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) {
                reject(new Error('Este navegador não oferece suporte ao armazenamento de documentos.'));
                return;
            }

            const request = indexedDB.open('Garage445Documentos', 1);
            request.onupgradeneeded = () => {
                const banco = request.result;
                if (!banco.objectStoreNames.contains('documentos')) {
                    const store = banco.createObjectStore('documentos', { keyPath: 'id' });
                    store.createIndex('veiculoId', 'veiculoId', { unique: false });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento de documentos.'));
        });
    }

    async abrirDocumentos(veiculoId) {
        const veiculo = this.db.veiculos.find(v => v.id === veiculoId);
        if (!veiculo) return;

        document.getElementById('documentos-veiculo-id').value = veiculoId;
        document.getElementById('documentos-veiculo-info').textContent =
            `${veiculo.marca} ${veiculo.modelo} • ${veiculo.ano} • Placa ${veiculo.placa}`;
        document.getElementById('form-documentos').reset();
        document.getElementById('documentos-veiculo-id').value = veiculoId;
        document.getElementById('lista-documentos').innerHTML = '<p class="documents-empty">Carregando documentos...</p>';
        this.openModal('modal-documentos');
        await this.listarDocumentos(veiculoId);
    }

    async listarDocumentos(veiculoId) {
        const area = document.getElementById('lista-documentos');
        try {
            const banco = await this.abrirBancoDocumentos();
            const documentos = await new Promise((resolve, reject) => {
                const tx = banco.transaction('documentos', 'readonly');
                const req = tx.objectStore('documentos').index('veiculoId').getAll(veiculoId);
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => reject(req.error);
            });
            banco.close();

            if (!documentos.length) {
                area.innerHTML = '<p class="documents-empty">Nenhum documento cadastrado para este veículo.</p>';
                return;
            }

            documentos.sort((a, b) => new Date(b.data) - new Date(a.data));
            area.innerHTML = documentos.map(doc => `
                <div class="document-item">
                    <div class="document-file-icon"><i class="fa-solid fa-file-pdf"></i></div>
                    <div class="document-details">
                        <strong>${this.escaparHtml(doc.nome)}</strong>
                        <small>${this.formatarTamanho(doc.tamanho)} • ${new Date(doc.data).toLocaleDateString('pt-BR')}</small>
                    </div>
                    <div class="document-actions">
                        <button type="button" class="btn-icon" title="Baixar PDF" onclick="app.baixarDocumento('${doc.id}')"><i class="fa-solid fa-download"></i></button>
                        <button type="button" class="btn-icon document-delete" title="Excluir PDF" onclick="app.excluirDocumento('${doc.id}', '${veiculoId}')"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
            `).join('');
        } catch (erro) {
            console.error(erro);
            area.innerHTML = '<p class="documents-error">Não foi possível carregar os documentos. Verifique se o navegador permite armazenamento local.</p>';
        }
    }

    async salvarDocumentos() {
        const veiculoId = document.getElementById('documentos-veiculo-id').value;
        const campoArquivos = document.getElementById('documentos-arquivos');
        const arquivos = Array.from(campoArquivos.files || []);
        if (!veiculoId || !arquivos.length) {
            alert('Selecione pelo menos um arquivo PDF.');
            return;
        }

        const limite = 15 * 1024 * 1024;
        for (const arquivo of arquivos) {
            if (arquivo.type !== 'application/pdf' && !arquivo.name.toLowerCase().endsWith('.pdf')) {
                alert(`O arquivo "${arquivo.name}" não é um PDF.`);
                return;
            }
            if (arquivo.size > limite) {
                alert(`O arquivo "${arquivo.name}" ultrapassa o limite de 15 MB.`);
                return;
            }
        }

        try {
            const banco = await this.abrirBancoDocumentos();
            await new Promise((resolve, reject) => {
                const tx = banco.transaction('documentos', 'readwrite');
                const store = tx.objectStore('documentos');
                arquivos.forEach(arquivo => store.add({
                    id: 'DOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9),
                    veiculoId,
                    nome: arquivo.name,
                    tamanho: arquivo.size,
                    tipo: 'application/pdf',
                    data: new Date().toISOString(),
                    arquivo
                }));
                tx.oncomplete = resolve;
                tx.onerror = () => reject(tx.error);
                tx.onabort = () => reject(tx.error || new Error('O salvamento foi cancelado.'));
            });
            banco.close();
            campoArquivos.value = '';
            await this.listarDocumentos(veiculoId);
            alert('Documento(s) salvo(s) com sucesso!');
        } catch (erro) {
            console.error(erro);
            alert('Não foi possível salvar os PDFs. O armazenamento do navegador pode estar cheio.');
        }
    }

    async baixarDocumento(documentoId) {
        try {
            const banco = await this.abrirBancoDocumentos();
            const doc = await new Promise((resolve, reject) => {
                const req = banco.transaction('documentos', 'readonly').objectStore('documentos').get(documentoId);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
            banco.close();
            if (!doc) return alert('Documento não encontrado.');

            const url = URL.createObjectURL(doc.arquivo);
            const link = document.createElement('a');
            link.href = url;
            link.download = doc.nome;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (erro) {
            console.error(erro);
            alert('Não foi possível baixar este documento.');
        }
    }

    async excluirDocumento(documentoId, veiculoId) {
        if (!confirm('Deseja realmente excluir este documento?')) return;
        try {
            const banco = await this.abrirBancoDocumentos();
            await new Promise((resolve, reject) => {
                const tx = banco.transaction('documentos', 'readwrite');
                tx.objectStore('documentos').delete(documentoId);
                tx.oncomplete = resolve;
                tx.onerror = () => reject(tx.error);
            });
            banco.close();
            await this.listarDocumentos(veiculoId);
        } catch (erro) {
            console.error(erro);
            alert('Não foi possível excluir o documento.');
        }
    }

    async limparTodosDocumentos() {
        try {
            const banco = await this.abrirBancoDocumentos();
            await new Promise((resolve, reject) => {
                const tx = banco.transaction('documentos', 'readwrite');
                tx.objectStore('documentos').clear();
                tx.oncomplete = resolve;
                tx.onerror = () => reject(tx.error);
            });
            banco.close();
        } catch (erro) {
            console.warn('Não foi possível limpar o armazenamento de PDFs:', erro);
        }
    }

    async excluirDocumentosDoVeiculo(veiculoId) {
        const banco = await this.abrirBancoDocumentos();
        await new Promise((resolve, reject) => {
            const tx = banco.transaction('documentos', 'readwrite');
            const store = tx.objectStore('documentos');
            const req = store.index('veiculoId').openCursor(IDBKeyRange.only(veiculoId));
            req.onsuccess = () => {
                const cursor = req.result;
                if (cursor) {
                    cursor.delete();
                    cursor.continue();
                }
            };
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
        banco.close();
    }

    escaparHtml(valor) {
        return String(valor ?? '').replace(/[&<>"']/g, caractere => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[caractere]));
    }

    formatarTamanho(bytes) {
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    addVeiculo() {
        const id = 'V' + Math.floor(Math.random() * 10000);
        const valorCompra = parseFloat(document.getElementById('v-compra').value);
        const valorGastos = parseFloat(document.getElementById('v-gastos').value) || 0;
        const marca = document.getElementById('v-marca').selectedOptions[0].text;
        const modelo = document.getElementById('v-modelo').selectedOptions[0].text;
        const placa = document.getElementById('v-placa').value.toUpperCase();

        const veiculo = {
            id: id,
            marca: marca,
            modelo: modelo,
            ano: document.getElementById('v-ano').selectedOptions[0].text,
            valorFipe: document.getElementById('v-fipe').value,
            placa: placa,
            valorCompra: valorCompra,
            valorGastos: valorGastos,
            valorVenda: parseFloat(document.getElementById('v-venda').value),
            status: document.getElementById('v-status').value,
            dataEntrada: new Date().toISOString()
        };
        this.db.veiculos.push(veiculo);

        // Lança a Compra no Fluxo de Caixa
        if (valorCompra > 0) {
            this.db.caixa.push({
                id: 'T' + Math.floor(Math.random() * 10000),
                veiculoId: id,
                descricao: `Compra: ${marca} ${modelo} (${placa})`,
                tipo: 'Saída',
                valor: valorCompra,
                data: new Date().toISOString()
            });
        }
        
        // Lança os Gastos Adicionais no Fluxo de Caixa
        if (valorGastos > 0) {
            this.db.caixa.push({
                id: 'T' + Math.floor(Math.random() * 10000),
                veiculoId: id,
                descricao: `Gastos de Preparação: ${marca} ${modelo} (${placa})`,
                tipo: 'Saída',
                valor: valorGastos,
                data: new Date().toISOString()
            });
        }

        this.saveDB();
        this.updateDashboard();
        this.renderVeiculos();
        this.renderCaixa();
        this.closeModal('modal-veiculo');
    }

    editVeiculo(id) {
        const veiculo = this.db.veiculos.find(v => v.id === id);
        if (!veiculo) return;

        document.getElementById('e-id').value = veiculo.id;
        document.getElementById('e-veiculo-nome').value = `${veiculo.marca} ${veiculo.modelo} (${veiculo.ano})`;
        document.getElementById('e-placa').value = veiculo.placa;
        document.getElementById('e-compra').value = veiculo.valorCompra;
        document.getElementById('e-venda').value = veiculo.valorVenda;
        document.getElementById('e-status').value = veiculo.status;

        const isVendido = veiculo.status === 'Vendido';
        document.getElementById('e-valor-final-group').style.display = isVendido ? 'block' : 'none';
        
        const clienteGroup = document.getElementById('e-cliente-group');
        if (clienteGroup) clienteGroup.style.display = isVendido ? 'block' : 'none';

        // Carregar a lista de clientes
        const selectCliente = document.getElementById('e-cliente');
        if (selectCliente) {
            selectCliente.innerHTML = '<option value="">Selecione o cliente</option>';
            this.db.clientes.forEach(c => {
                selectCliente.innerHTML += `<option value="${c.id}">${c.nome}</option>`;
            });

            // Se o carro já estava vendido, seleciona o cliente correspondente
            if (isVendido) {
                const venda = this.db.vendas.find(v => v.veiculoId === id);
                if (venda && venda.clienteId) {
                    selectCliente.value = venda.clienteId;
                }
            }
        }

        this.openModal('modal-editar');
    }

    salvarEdicao() {
        const id = document.getElementById('e-id').value;
        const veiculo = this.db.veiculos.find(v => v.id === id);
        if (!veiculo) return;

        const novoStatus = document.getElementById('e-status').value;
        const eraVendido = veiculo.status === 'Vendido';

        veiculo.placa = document.getElementById('e-placa').value.toUpperCase();
        veiculo.valorCompra = parseFloat(document.getElementById('e-compra').value);
        veiculo.valorVenda = parseFloat(document.getElementById('e-venda').value);
        veiculo.status = novoStatus;

        if (novoStatus === 'Vendido' && !eraVendido) {
            const valorFinalInput = document.getElementById('e-valor-final').value;
            const valorFinal = valorFinalInput ? parseFloat(valorFinalInput) : veiculo.valorVenda;
            
            // Pega o cliente selecionado
            const clienteId = document.getElementById('e-cliente') ? document.getElementById('e-cliente').value : '';
            let nomeClienteExtra = "";
            if (clienteId) {
                const clienteData = this.db.clientes.find(c => c.id === clienteId);
                if (clienteData) nomeClienteExtra = ` - Cliente: ${clienteData.nome}`;
            }

            this.db.vendas.push({
                veiculoId: veiculo.id,
                clienteId: clienteId, // Salva o cliente vinculado
                valorFinal,
                valorCompra: veiculo.valorCompra,
                data: new Date().toISOString()
            });
            
            this.db.caixa.push({
                id: 'T' + Math.floor(Math.random() * 10000),
                veiculoId: veiculo.id, // Vincula a transação ao carro
                descricao: `Venda Veículo: ${veiculo.marca} ${veiculo.modelo} (${veiculo.placa})${nomeClienteExtra}`,
                tipo: 'Entrada',
                valor: valorFinal,
                data: new Date().toISOString()
            });
        } 
        else if (eraVendido && novoStatus !== 'Vendido') {
            // Remove a venda do histórico de vendas
            this.db.vendas = this.db.vendas.filter(v => v.veiculoId !== veiculo.id);
            
            // Remove APENAS as 'Entradas' (vendas) vinculadas a este veículo do caixa
            this.db.caixa = this.db.caixa.filter(t => !(t.veiculoId === veiculo.id && t.tipo === 'Entrada'));
        }

        this.saveDB();
        this.updateDashboard();
        this.renderVeiculos();
        this.updateCharts();
        this.renderCaixa();
        this.closeModal('modal-editar');
    }

    renderVeiculos(filter = '') {
        const tbody = document.querySelector('#table-veiculos tbody');
        if(!tbody) return;
        tbody.innerHTML = '';

        const veiculos = this.db.veiculos.filter(v =>
            v.modelo.toLowerCase().includes(filter.toLowerCase()) ||
            v.marca.toLowerCase().includes(filter.toLowerCase()) ||
            v.placa.includes(filter.toUpperCase())
        );

        veiculos.forEach(v => {
            const badgeClass = v.status.toLowerCase().replace(/\s+/g, '-');
            
            // Lógica adicionada para buscar o cliente se o veículo estiver vendido
            let nomeCliente = '-';
            if (v.status === 'Vendido') {
                const venda = this.db.vendas.find(vd => vd.veiculoId === v.id);
                if (venda && venda.clienteId) {
                    const cliente = this.db.clientes.find(c => c.id === venda.clienteId);
                    if (cliente) {
                        nomeCliente = cliente.nome;
                    }
                }
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${v.id}</strong></td>
                <td>${v.marca} ${v.modelo}</td>
                <td>${v.placa}</td>
                <td>${v.ano}</td>
                <td><span class="badge ${badgeClass}">${v.status}</span></td>
                <td>${nomeCliente}</td>
                <td>${this.formatCurrency(v.valorVenda)}</td>
                <td>
                    <button class="btn-icon" title="Documentos do veículo" onclick="app.abrirDocumentos('${v.id}')"><i class="fa-solid fa-folder-open"></i></button>
                    <button class="btn-icon" title="Editar" onclick="app.editVeiculo('${v.id}')"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn-icon" title="Excluir" style="color: var(--danger)" onclick="app.deleteVeiculo('${v.id}')"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    deleteVeiculo(id) {
        if (confirm('Tem certeza que deseja excluir este veículo?')) {
            this.db.veiculos = this.db.veiculos.filter(v => v.id !== id);
            this.excluirDocumentosDoVeiculo(id).catch(err => console.error('Erro ao excluir documentos do veículo:', err));
            this.db.vendas = this.db.vendas.filter(v => v.veiculoId !== id);
            this.saveDB();
            this.updateDashboard();
            this.renderVeiculos();
            this.updateCharts();
        }
    }

    updateDashboard() {
        const emEstoque = this.db.veiculos.filter(v => v.status !== 'Vendido');
        const totalInvestido = emEstoque.reduce((acc, v) => acc + v.valorCompra, 0);
        const valorEstimado = emEstoque.reduce((acc, v) => acc + v.valorVenda, 0);
        const now = new Date();
        const vendidosNoMes = this.db.vendas.filter(v => {
            const dv = new Date(v.data);
            return dv.getFullYear() === now.getFullYear() && dv.getMonth() === now.getMonth();
        }).length;

        const kEstoque = document.getElementById('kpi-estoque');
        const kInvestido = document.getElementById('kpi-investido');
        const kEstimado = document.getElementById('kpi-estimado');
        const kVendidos = document.getElementById('kpi-vendidos');

        if(kEstoque) kEstoque.innerText = emEstoque.length;
        if(kInvestido) kInvestido.innerText = this.formatCurrency(totalInvestido);
        if(kEstimado) kEstimado.innerText = this.formatCurrency(valorEstimado);
        if(kVendidos) kVendidos.innerText = vendidosNoMes;
    }

    addCliente() {
        const cpf = document.getElementById('cli-cpf').value;
        const telefone = document.getElementById('cli-telefone').value;
        const cpfNumeros = cpf.replace(/\D/g, '');
        const telefoneNumeros = telefone.replace(/\D/g, '');

        if (cpfNumeros.length !== 11 && cpfNumeros.length !== 14) {
            alert('Digite um CPF com 11 números ou CNPJ com 14 números.');
            document.getElementById('cli-cpf').focus();
            return;
        }

        if (telefoneNumeros.length !== 10 && telefoneNumeros.length !== 11) {
            alert('Digite um telefone válido com DDD (10 ou 11 números).');
            document.getElementById('cli-telefone').focus();
            return;
        }

        const cliente = {
            id: 'C' + Math.floor(Math.random() * 10000),
            nome: document.getElementById('cli-nome').value,
            cpf: document.getElementById('cli-cpf').value,
            telefone: document.getElementById('cli-telefone').value,
            dataCadastro: new Date().toISOString()
        };
        this.db.clientes.push(cliente);
        this.saveDB();
        this.renderClientes();
        this.closeModal('modal-cliente');
    }

    renderClientes() {
        const tbody = document.querySelector('#table-clientes tbody');
        if(!tbody) return;
        tbody.innerHTML = '';
        this.db.clientes.forEach(c => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${c.nome}</strong></td>
                <td>${c.cpf}</td>
                <td>${c.telefone}</td>
                <td>
                    <button class="btn-icon" title="Excluir" style="color: var(--danger)" onclick="app.deleteCliente('${c.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    deleteCliente(id) {
        if (confirm('Tem certeza que deseja excluir este cliente?')) {
            this.db.clientes = this.db.clientes.filter(c => c.id !== id);
            this.saveDB();
            this.renderClientes();
        }
    }

    addTransacao() {
        const transacao = {
            id: 'T' + Math.floor(Math.random() * 10000),
            descricao: document.getElementById('c-descricao').value,
            tipo: document.getElementById('c-tipo').value,
            valor: parseFloat(document.getElementById('c-valor').value),
            data: new Date().toISOString()
        };
        this.db.caixa.push(transacao);
        this.saveDB();
        this.renderCaixa();
        this.closeModal('modal-caixa');
    }

    renderCaixa() {
        const tbody = document.querySelector('#table-caixa tbody');
        if(!tbody) return;
        tbody.innerHTML = '';

        let totalEntradas = 0;
        let totalSaidas = 0;
        const transacoes = [...this.db.caixa].sort((a, b) => new Date(b.data) - new Date(a.data));

        transacoes.forEach(t => {
            if (t.tipo === 'Entrada') totalEntradas += t.valor;
            else totalSaidas += t.valor;

            const dataFormatada = new Date(t.data).toLocaleDateString('pt-BR');
            const corTipo = t.tipo === 'Entrada' ? 'var(--success)' : 'var(--danger)';
            const iconeTipo = t.tipo === 'Entrada' ? '<i class="fa-solid fa-arrow-up"></i>' : '<i class="fa-solid fa-arrow-down"></i>';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${dataFormatada}</td>
                <td>${t.descricao}</td>
                <td style="color: ${corTipo}; font-weight: bold;">${iconeTipo} ${t.tipo}</td>
                <td>${this.formatCurrency(t.valor)}</td>
                <td>
                    <button class="btn-icon" title="Excluir Transação" style="color: var(--danger)" onclick="app.deleteTransacao('${t.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        const kpiEntradas = document.getElementById('caixa-entradas');
        const kpiSaidas = document.getElementById('caixa-saidas');
        const kpiLucro = document.getElementById('caixa-lucro');

        if(kpiEntradas) kpiEntradas.innerText = this.formatCurrency(totalEntradas);
        if(kpiSaidas) kpiSaidas.innerText = this.formatCurrency(totalSaidas);
        if(kpiLucro) {
            const lucro = totalEntradas - totalSaidas;
            kpiLucro.innerText = this.formatCurrency(lucro);
            kpiLucro.style.color = lucro >= 0 ? 'var(--success)' : 'var(--danger)';
        }
    }

    deleteTransacao(id) {
        if (confirm('Tem certeza que deseja excluir esta transação do caixa?')) {
            this.db.caixa = this.db.caixa.filter(t => t.id !== id);
            this.saveDB();
            this.renderCaixa();
        }
    }

    limparDados() {
        if (confirm('AVISO: Isso apagará TODOS os dados salvos no sistema. Deseja continuar?')) {
            if(confirm('Tem certeza absoluta? Não será possível recuperar os dados.')) {
                localStorage.removeItem('autosys_db');
                this.limparTodosDocumentos().finally(() => window.location.reload());
            }
        }
    }

    async iniciarFipe() {
        try {
            this.selectMarca = document.getElementById('v-marca');
            this.selectModelo = document.getElementById('v-modelo');
            this.selectAno = document.getElementById('v-ano');
            this.valorFipe = document.getElementById('v-fipe');

            if(!this.selectMarca) return;

            const marcas = await buscarMarcas();
            this.selectMarca.innerHTML = '<option value="">Selecione a marca</option>';
            marcas.forEach(m => this.selectMarca.innerHTML += `<option value="${m.code}">${m.name}</option>`);

            this.selectMarca.onchange = async () => {
                this.selectModelo.innerHTML = '<option value="">Carregando...</option>';
                this.selectAno.innerHTML = '<option value="">Selecione o modelo</option>';
                this.valorFipe.value = '';
                if (!this.selectMarca.value) return;

                try {
                    const modelos = await buscarModelos(this.selectMarca.value);
                    this.selectModelo.innerHTML = '<option value="">Selecione o modelo</option>';
                    modelos.forEach(m => this.selectModelo.innerHTML += `<option value="${m.code}">${m.name}</option>`);
                } catch (err) {
                    this.selectModelo.innerHTML = '<option value="">Erro ao carregar modelos</option>';
                }
            };

            this.selectModelo.onchange = async () => {
                this.selectAno.innerHTML = '<option value="">Carregando...</option>';
                this.valorFipe.value = '';
                if (!this.selectModelo.value) return;

                try {
                    const anos = await buscarAnos(this.selectMarca.value, this.selectModelo.value);
                    this.selectAno.innerHTML = '<option value="">Selecione o ano</option>';
                    anos.forEach(a => this.selectAno.innerHTML += `<option value="${a.code}">${a.name}</option>`);
                } catch (err) {
                    this.selectAno.innerHTML = '<option value="">Erro ao carregar anos</option>';
                }
            };

            this.selectAno.onchange = async () => {
                this.valorFipe.value = 'Buscando...';
                if (!this.selectAno.value) {
                    this.valorFipe.value = '';
                    return;
                }
                try {
                    const c = await buscarVeiculo(this.selectMarca.value, this.selectModelo.value, this.selectAno.value);
                    this.valorFipe.value = c.price || 'Não encontrado';
                } catch (err) {
                    this.valorFipe.value = 'Erro ao consultar FIPE';
                }
            };
        } catch (error) {}
    }
}

// Inicializar a aplicação
const app = new AutoSys();