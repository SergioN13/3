// script.js - unificado para agua.html e material.html
(function() {
    "use strict";

    function loadLS(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v ? JSON.parse(v) : fallback;
        } catch (e) {
            console.error('loadLS', key, e);
            return fallback;
        }
    }

    function saveLS(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error('saveLS', key, e);
        }
    }

    function fmtDisplay(iso) {
        const d = new Date(iso);
        if (isNaN(d)) return iso;
        return d.toLocaleString();
    }

    // ======= NOVA FUNÇÃO PARA DOWNLOAD XLSX =======
    function downloadXLSX(filename, rows) {
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Registros");
        XLSX.writeFile(wb, filename);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const title = (document.title || '').toLowerCase();
        const path = (location.pathname || '').toLowerCase();

        const isMaterial = document.body.classList.contains('material-theme') || title.includes('materia');
        const isAgua = title.includes('água') || title.includes('garrafões') || path.endsWith('agua.html');

        if (isMaterial) initMaterialPage();
        if (isAgua) initAguaPage();
    });

    // ======== PÁGINA ÁGUA ========
    function initAguaPage() {
        const LS_estoque = 'agua_estoque';
        const LS_registros = 'agua_registros';

        let estoque = loadLS(LS_estoque, 0);
        let registros = loadLS(LS_registros, []);

        const el = id => document.getElementById(id);
        const form = el('saidaForm');
        if (!form) return;

        const estoqueInicial = el('estoqueInicial');
        const setEstoqueBtn = el('setEstoqueBtn');
        const resetDataBtn = el('resetDataBtn');
        const stockPill = el('stock-pill');
        const estoqueAtualEl = el('estoqueAtual');
        const totalMesEl = el('totalMes');
        const resumoSecoesEl = el('resumoSecoes');
        const tbody = el('tbodyRegistros');
        const emptyMsg = el('emptyMsg');
        const copyBtn = el('copyBtn');
        const downloadBtn = el('downloadBtn');

        function saveAll() {
            saveLS(LS_estoque, estoque);
            saveLS(LS_registros, registros);
        }

        function calcTotalMes(list) {
            const now = new Date();
            return list.reduce((s, r) => {
                const d = new Date(r.data);
                if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                    return s + Number(r.quantidade || 0);
                }
                return s;
            }, 0);
        }

        function resumoSecoes(list) {
            const now = new Date();
            const map = {};
            list.forEach(r => {
                const d = new Date(r.data);
                if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                    const s = (r.secao || 'Sem seção').trim();
                    map[s] = (map[s] || 0) + Number(r.quantidade || 0);
                }
            });
            const entries = Object.entries(map);
            if (entries.length === 0) return 'Nenhum registro ainda';
            return entries.map(([k, v]) => `${k}: ${v}`).join(' — ');
        }

        function renderTable() {
            tbody.innerHTML = '';
            if (!registros || registros.length === 0) {
                emptyMsg.style.display = 'block';
                return;
            }
            emptyMsg.style.display = 'none';
            registros.forEach((r, idx) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
          <td>${fmtDisplay(r.data)}</td>
          <td>${escapeHtml(r.secao)}</td>
          <td>${escapeHtml(r.nome)}</td>
          <td>${escapeHtml(r.protocolo)}</td>
          <td>${escapeHtml(r.contrato)}</td>
          <td>${r.quantidade}</td>
          <td class="actions">
            <button class="btn-ghost" data-idx="${idx}" data-action="del">Excluir</button>
          </td>
        `;
                tbody.appendChild(tr);
            });
        }

        function updateUI() {
            stockPill && (stockPill.textContent = `Estoque: ${estoque}`);
            estoqueAtualEl && (estoqueAtualEl.textContent = estoque);
            totalMesEl && (totalMesEl.textContent = calcTotalMes(registros));
            resumoSecoesEl && (resumoSecoesEl.textContent = resumoSecoes(registros));
            renderTable();
        }

        // eventos
        setEstoqueBtn && setEstoqueBtn.addEventListener('click', () => {
            const v = Number(estoqueInicial.value);
            if (!Number.isFinite(v) || v < 0) {
                alert('Informe um estoque inicial válido (0 ou mais).');
                return;
            }
            estoque = Math.floor(v);
            saveAll();
            updateUI();
            estoqueInicial.value = '';
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const secao = (el('secao').value || '').trim();
            const nome = (el('nome').value || '').trim();
            const protocolo = (el('protocolo').value || '').trim();
            const contrato = (el('contrato').value || '').trim();
            const quantidade = Number(el('quantidade').value);

            if (!secao || !nome || !protocolo || !contrato || !Number.isFinite(quantidade) || quantidade <= 0) {
                alert('Preencha todos os campos corretamente.');
                return;
            }
            if (quantidade > estoque) {
                alert('Estoque insuficiente!');
                return;
            }

            estoque = estoque - quantidade;
            const registro = {
                data: new Date().toISOString(),
                secao,
                nome,
                protocolo,
                contrato,
                quantidade: Math.floor(quantidade)
            };
            registros.push(registro);
            saveAll();
            updateUI();
            form.reset();
        });

        // del via event delegation
        tbody.addEventListener('click', (ev) => {
            const btn = ev.target.closest('button[data-action="del"]');
            if (!btn) return;
            const idx = Number(btn.getAttribute('data-idx'));
            if (!Number.isFinite(idx)) return;
            if (!confirm('Excluir este registro? O estoque será restituído.')) return;
            const r = registros[idx];
            estoque = Number(estoque) + Number(r.quantidade || 0);
            registros.splice(idx, 1);
            saveAll();
            updateUI();
        });

        resetDataBtn && resetDataBtn.addEventListener('click', () => {
            if (!confirm('Tem certeza que deseja apagar todos os dados de água?')) return;
            localStorage.removeItem(LS_estoque);
            localStorage.removeItem(LS_registros);
            estoque = 0;
            registros = [];
            updateUI();
            alert('Dados de água resetados.');
        });

        copyBtn && copyBtn.addEventListener('click', async() => {
            if (!registros || registros.length === 0) { alert('Nenhum registro para copiar.'); return; }
            const rows = [
                ['Data/Hora', 'Seção', 'Quem retirou', 'Protocolo', 'Contrato', 'Quantidade'],
                ...registros.map(r => [fmtDisplay(r.data), r.secao, r.nome, r.protocolo, r.contrato, r.quantidade])
            ];
            try {
                await navigator.clipboard.writeText(rows.map(r => r.join(',')).join('\n'));
                alert('Registros copiados para área de transferência (CSV).');
            } catch (e) {
                downloadXLSX('registros_agua.xlsx', rows);
            }
        });

        downloadBtn && downloadBtn.addEventListener('click', () => {
            if (!registros || registros.length === 0) { alert('Nenhum registro para baixar.'); return; }
            const rows = [
                ['Data/Hora', 'Seção', 'Quem retirou', 'Protocolo', 'Contrato', 'Quantidade'],
                ...registros.map(r => [fmtDisplay(r.data), r.secao, r.nome, r.protocolo, r.contrato, r.quantidade])
            ];
            downloadXLSX('registros_agua.xlsx', rows);
        });

        // util
        function escapeHtml(s) {
            if (s === null || s === undefined) return '';
            return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        }

        // inicializa
        updateUI();
    }

    // ======== PÁGINA MATERIAIS ========
    function initMaterialPage() {
        const LS_materiais = 'materiais';
        const LS_registros = 'materiais_registros';

        let materiais = loadLS(LS_materiais, []);
        let registros = loadLS(LS_registros, []);

        const el = id => document.getElementById(id);
        const novoMaterial = el('novoMaterial');
        const estoqueMaterial = el('estoqueMaterial');
        const addMaterialBtn = el('addMaterialBtn');
        const resetDataBtn = el('resetDataBtn');
        const materialSelect = el('material');
        const estoqueAtualEl = el('estoqueAtual');
        const stockPill = el('stock-pill');
        const totalMesEl = el('totalMes');
        const resumoSecoesEl = el('resumoSecoes');
        const tbody = el('tbodyRegistros');
        const emptyMsg = el('emptyMsg');
        const form = el('saidaForm');
        const copyBtn = el('copyBtn');
        const downloadBtn = el('downloadBtn');

        if (!form) return;

        function saveAll() {
            saveLS(LS_materiais, materiais);
            saveLS(LS_registros, registros);
        }

        function atualizarSelect() {
            if (!materialSelect) return;
            materialSelect.innerHTML = '';
            materiais.forEach((m, idx) => {
                const opt = document.createElement('option');
                opt.value = idx;
                opt.textContent = `${m.nome} (Estoque: ${m.estoque})`;
                materialSelect.appendChild(opt);
            });
            atualizarEstoqueTotal();
        }

        function atualizarEstoqueTotal() {
            const total = materiais.reduce((s, m) => s + Number(m.estoque || 0), 0);
            estoqueAtualEl && (estoqueAtualEl.textContent = total);
            stockPill && (stockPill.textContent = `Estoque total: ${total}`);
        }

        function calcTotalMes(list) {
            const now = new Date();
            return list.reduce((s, r) => {
                const d = new Date(r.data);
                if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                    return s + Number(r.quantidade || 0);
                }
                return s;
            }, 0);
        }

        function resumoSecoes(list) {
            const now = new Date();
            const map = {};
            list.forEach(r => {
                const d = new Date(r.data);
                if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
                    const s = (r.secao || 'Sem seção').trim();
                    map[s] = (map[s] || 0) + Number(r.quantidade || 0);
                }
            });
            const entries = Object.entries(map);
            if (entries.length === 0) return 'Nenhum registro ainda';
            return entries.map(([k, v]) => `${k}: ${v}`).join(' — ');
        }

        function renderTable() {
            tbody.innerHTML = '';
            if (!registros || registros.length === 0) {
                emptyMsg.style.display = 'block';
                return;
            }
            emptyMsg.style.display = 'none';
            registros.forEach((r, idx) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
          <td>${fmtDisplay(r.data)}</td>
          <td>${escapeHtml(r.material)}</td>
          <td>${escapeHtml(r.secao)}</td>
          <td>${escapeHtml(r.nome)}</td>
          <td>${escapeHtml(r.protocolo)}</td>
          <td>${escapeHtml(r.contrato)}</td>
          <td>${r.quantidade}</td>
          <td class="actions">
            <button class="btn-ghost" data-idx="${idx}" data-action="del">Excluir</button>
          </td>
        `;
                tbody.appendChild(tr);
            });
        }

        // eventos
        addMaterialBtn && addMaterialBtn.addEventListener('click', () => {
            const nome = (novoMaterial.value || '').trim();
            const estoque = Number(estoqueMaterial.value || 0);
            if (!nome) { alert('Informe o nome do material.'); return; }
            if (!Number.isFinite(estoque) || estoque < 0) { alert('Estoque inválido.'); return; }
            const idx = materiais.findIndex(m => m.nome.toLowerCase() === nome.toLowerCase());
            if (idx >= 0) {
                materiais[idx].estoque = Number(materiais[idx].estoque || 0) + Math.floor(estoque);
            } else {
                materiais.push({ nome, estoque: Math.floor(estoque) });
            }
            saveAll();
            atualizarSelect();
            novoMaterial.value = '';
            estoqueMaterial.value = '';
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const idx = Number(materialSelect.value);
            const quantidade = Number(el('quantidade').value);
            const secao = (el('secao').value || '').trim();
            const nome = (el('nome').value || '').trim();
            const protocolo = (el('protocolo').value || '').trim();
            const contrato = (el('contrato').value || '').trim();

            if (!Number.isFinite(idx) || idx < 0 || idx >= materiais.length) {
                alert('Selecione um material válido.');
                return;
            }
            if (!secao || !nome || !protocolo || !contrato || !Number.isFinite(quantidade) || quantidade <= 0) {
                alert('Preencha todos os campos corretamente.');
                return;
            }
            if (quantidade > materiais[idx].estoque) {
                alert('Estoque insuficiente!');
                return;
            }
            materiais[idx].estoque = Number(materiais[idx].estoque) - Math.floor(quantidade);
            const registro = {
                data: new Date().toISOString(),
                material: materiais[idx].nome,
                secao,
                nome,
                protocolo,
                contrato,
                quantidade: Math.floor(quantidade)
            };
            registros.push(registro);
            saveAll();
            atualizarSelect();
            renderTable();
            form.reset();
        });

        tbody.addEventListener('click', (ev) => {
            const btn = ev.target.closest('button[data-action="del"]');
            if (!btn) return;
            const idx = Number(btn.getAttribute('data-idx'));
            if (!Number.isFinite(idx)) return;
            if (!confirm('Excluir este registro? O estoque será restituído.')) return;
            const r = registros[idx];
            const matIdx = materiais.findIndex(m => m.nome === r.material);
            if (matIdx >= 0) {
                materiais[matIdx].estoque = Number(materiais[matIdx].estoque || 0) + Number(r.quantidade || 0);
            }
            registros.splice(idx, 1);
            saveAll();
            atualizarSelect();
            renderTable();
        });

        resetDataBtn && resetDataBtn.addEventListener('click', () => {
            if (!confirm('Tem certeza que deseja apagar todos os materiais e registros?')) return;
            localStorage.removeItem(LS_materiais);
            localStorage.removeItem(LS_registros);
            materiais = [];
            registros = [];
            atualizarSelect();
            renderTable();
            alert('Dados de materiais resetados.');
        });

        copyBtn && copyBtn.addEventListener('click', async() => {
            if (!registros || registros.length === 0) { alert('Nenhum registro para copiar.'); return; }
            const rows = [
                ['Data/Hora', 'Material', 'Seção', 'Quem retirou', 'Protocolo', 'Contrato', 'Quantidade'],
                ...registros.map(r => [fmtDisplay(r.data), r.material, r.secao, r.nome, r.protocolo, r.contrato, r.quantidade])
            ];
            try {
                await navigator.clipboard.writeText(rows.map(r => r.join(',')).join('\n'));
                alert('Registros copiados para área de transferência (CSV).');
            } catch (e) {
                downloadXLSX('registros_materiais.xlsx', rows);
            }
        });

        downloadBtn && downloadBtn.addEventListener('click', () => {
            if (!registros || registros.length === 0) { alert('Nenhum registro para baixar.'); return; }
            const rows = [
                ['Data/Hora', 'Material', 'Seção', 'Quem retirou', 'Protocolo', 'Contrato', 'Quantidade'],
                ...registros.map(r => [fmtDisplay(r.data), r.material, r.secao, r.nome, r.protocolo, r.contrato, r.quantidade])
            ];
            downloadXLSX('registros_materiais.xlsx', rows);
        });

        function escapeHtml(s) {
            if (s === null || s === undefined) return '';
            return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        }

        // inicialização
        atualizarSelect();
        renderTable();
        totalMesEl && (totalMesEl.textContent = calcTotalMes(registros));
        resumoSecoesEl && (resumoSecoesEl.textContent = resumoSecoes(registros));
    }

})();