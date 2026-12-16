# nexusvendas.com — Loja de Contas e Itens Blox Fruits 🍎

Site de vendas de **contas do Blox Fruits (Roblox), espadas e serviços**, com **área restrita do dono** para adicionar produtos e preços.

## Como abrir

Opção 1 — só abrir o arquivo `index.html` no navegador (modo demonstração: Pix copia-e-cola da sua chave; sem servidor não há detecção — a liberação acontece pelo botão de teste do dono logado).

Opção 2 — servidor da loja (**recomendado**, com detecção real de Pix):

```bash
cd "loja-blox-fruits"
MP_ACCESS_TOKEN=SEU_TOKEN_DO_MERCADO_PAGO python3 server.py
# depois abra http://localhost:8000
```

O `server.py` serve o site **e** os endpoints de pagamento na mesma origem — o site detecta o servidor sozinho, sem configurar nada no painel. Sem token, ele responderá `pix_not_configured` e o site volta pro modo manual automaticamente.

### Pagamento real com detecção automática (Mercado Pago) 💚
1. Crie um aplicativo no [Mercado Pago Developers](https://www.mercadopago.com.br/developers) e pegue o **Access Token** (credenciais de teste servem pra testar; de produção pra valer).
2. Rode: `MP_ACCESS_TOKEN=... PUBLIC_BASE_URL=https://seu-dominio MP_WEBHOOK_SECRET=... python3 server.py` (o `PUBLIC_BASE_URL` público e HTTPS é o que permite o Mercado Pago avisar o webhook; pra testar do PC, exponha com um túnel HTTPS, ex.: ngrok).
3. No painel do Mercado Pago → Webhooks, cadastre `https://seu-dominio/webhook/mercadopago` (evento de pagamentos) e copie o **segredo** pra `MP_WEBHOOK_SECRET` (o servidor valida a assinatura `x-signature`).
4. Fluxo: cliente finaliza → servidor cria o Pix → cliente paga → Mercado Pago chama o webhook **e** o site consulta a cada 3s → status `approved` = **nick/senha liberados na hora** (tela ou chat do Miguel), conta marcada vendida — sem o cliente precisar tocar em nada (não existe botão manual de confirmação pro cliente; só o servidor libera, ao detectar). **Como o dono sabe:** aba **⚡ Vendas** mostra o status e a data/hora do pagamento (`pago ...`), o contador “aguardando Pix • entregues” no dashboard e o selo de pendentes na aba; ao entrar no painel o navegador pede permissão e **notifica cada Pix detectado**; no servidor, as linhas `[webhook]`/`[pix]` no terminal e o `server-data.json` registram tudo.

**Teste local sem Mercado Pago:** rode com `PIX_SIMULATE=1 python3 server.py` — o servidor gera um Pix de teste (chave em `PIX_KEY`, padrão `polinatadigital@gmail.com`); pra aprovar o teste, rode `curl -X POST -d '{"txid":"BF-XXXXXX"}' http://localhost:8000/api/pix/simulate-approve` (o polling do site detecta e libera sozinho, exatamente como no modo real — não há botão de simulação na tela do cliente). Sem token e sem simulação, `/api/pix/create` responde `pix_not_configured` e o site mostra o aviso “detecção automática indisponível”, caindo pro código Pix local (a liberação só acontece via detecção do servidor ou pelo teste grátis do dono logado).

## Área do dono (só você acessa) 🔒

1. Clique em **🔒 Área do Dono** no topo do site.
2. **Primeiro acesso:** o site pede para você **criar a senha de dono** (mínimo 6 caracteres). Guarde bem — é ela que protege o painel.
3. Nos próximos acessos, basta digitar essa senha para entrar.

No painel você pode:

- **➕ Adicionar/editar produtos**: categoria (Conta, Espada, Outros/Serviços), nome, **preço**, preço antigo (desconto), estoque, emoji/cor do card ou URL de imagem, descrição e detalhes (nível, bounty, mastery...).
- **Ocultar/ativar e excluir** produtos (oculto não aparece na loja).
- **🎮 Cofre de contas**: cadastre cada conta à venda com **nick + senha** (com mostrar/ocultar), e-mail, nível e observações. A senha fica mascarada na lista (👁 ver, 📋 copiar nick/senha) e **só aparece dentro da Área do Dono**. Vinculando a conta a um produto de “Conta” e deixando **Disponível**, ela soma **+1 no estoque**; ao marcar **Vendida** (manual, fora de uma compra), baixa sozinho. **O estoque de uma compra só baixa na confirmação do pagamento** (`confirmPaid`): criar a compra apenas **reserva** a conta do cofre — se não pagar/cancelar, ela volta ao cofre sem nunca ter consumido estoque. Fluxo (loja digital, entrega automática): cliente compra uma conta → a conta do cofre é **reservada automaticamente** (vinculada ao produto primeiro) → cliente paga no Pix → a detecção libera → **nick e senha aparecem na tela na hora** (no site ou no chat do atendente) e a conta é marcada vendida sozinha. Em **⚡ Vendas** fica o registro com o bloco `nick: ...` / `senha: ...` entregue. Compras antigas ou sem conta no momento têm o botão **“🎮 Atribuir do cofre agora”** no próprio registro.
- **Ver pedidos** feitos pelos clientes e mudar o status (pendente → pago → entregue).
- **Configurações**: nome da loja, **e-mail de suporte** (botões viram `mailto:`), **link do Discord do suporte** (botão 💬 Suporte do topo, carrinho, checkout e chat), chave Pix (exibida no checkout) e texto da barra superior.
- **Trocar a senha** e **exportar/importar backup** (JSON).

## Atendente IA (conversa de verdade) 💬 + Pix copia e cola 💚

O botão **“Falar com o atendente”** abre um chat com uma persona com nome (padrão **Miguel**, trocável no painel) que conversa como uma pessoa:

- **Tira dúvidas**: entrega/prazo, segurança (“é golpe?”), reembolso/garantia, desconto, cartão/parcelamento, trocar a senha da conta, horário de atendimento e até “falar com o dono” (repasse pro seu e-mail de suporte).
- **Entende português de verdade**: apelidos e erros de digitação (“kitsuni”, “boodha”, “conta ate 90”) — busca fuzzy nos produtos e categorias.
- **Pega o pedido no chat**: “quero essa conta” → adiciona, pergunta nome, **e-mail** (validado), usuário do Roblox e pagamento, e **cria a compra ali mesmo** (com QR/copia e cola e entrega automática ao detectar o pagamento).
- **Entrega imediata, sem rastreio**: comprou → pagou no Pix → detecção libera e o nick/senha chegam na hora (site ou chat). As entregas ficam guardadas em **📦 Minhas Compras** — não há consulta de status/rastreamento nem botão manual pro cliente.
- **Tem memória da conversa**: lembra nome, orçamento (“mais barato até R$ X”) e o último pedido; se o cliente adiciona algo no catálogo depois de falar com ele, ele comenta e oferece fechar.
- **Tom humano**: saudação por horário (bom dia/tarde/noite), “digitando...” com tempo proporcional à resposta, frases variadas e botão de remover item do carrinho no chat.

Funciona **sem chave de API** (IA local integrada, roda no navegador). É um atendente *virtual* — ele se apresenta como IA se perguntarem, e transfere pro dono quando necessário.

**Para ativar o Pix copia e cola**, no Painel do Dono → Configurações preencha: **Chave Pix**, **Nome do recebedor** e **Cidade do recebedor**. A tela de pagamento mostra o **QR Code** (no modo servidor, o QR vem do Mercado Pago; no modo manual, é gerado via `api.qrserver.com` a partir do código Pix) junto do código copia e cola.

**Estilo BX Vendas (adaptado):** cards com nome em caixa alta, selos “⚡ Entrega Flash”/“💚 PIX aprovação imediata”, desconto % e botão **COMPRAR AGORA** (vai direto pro checkout); grade **“Escolha sua categoria”**; área do cliente **📦 Minhas Compras** (nick/senha entregues sempre disponíveis); seção **⭐ Avaliações** (o cliente avalia com estrelas após a entrega — nada de avaliações falsas); rodapé com selos PIX/Entrega Instantânea/100% Seguro. A marca continua sendo a sua — inspirado no formato, sem copiar nome/logo da BX.

**Cupom de desconto:** em Configurações defina **código + %** (ex.: `BF10` = 10%). O cliente aplica no carrinho (🎟️), o desconto entra no total e no valor do Pix, e o cupom é consumido na compra.

**IA que responde qualquer pergunta:** o **Miguel** tem um cérebro local bem amplo (contas/espadas da loja, Blox Fruits — level max, despertar, V4, Godhuman, Sea 2/3, meta de frutas/espadas — Roblox — recuperar conta, 2FA, trocar nick, ban — e conversa geral: piadas, histórias, matemática simples, horas/data, capitais, traduções básicas, gírias). Para perguntas fora disso, plugue uma **IA externa**: em Configurações → **URL do assistente de IA** (+ **Chave de API**, se o seu endpoint pedir) aponte pra um endpoint seu compatível com OpenAI (`POST` com `{messages:[...]}`; respostas aceitas: `choices[0].message.content`, `output`, `response`, `reply`, `text`). O Miguel envia o contexto real da loja (produtos e preços) na conversa, pra IA externa nunca inventar preço. Se falhar, volta pra IA local. ⚠️ Pra loja pública, rode a IA num servidor/rota sua — chave de API salva no navegador não deve ser exposta aos clientes.

## Como funciona a venda

1. Cliente escolhe a conta/produto → **Adicionar ao carrinho** → **Finalizar compra** (ou fecha pelo atendente IA no chat).
2. Gera o **Pix copia e cola** com o valor exato (sua chave em Configurações). A conta do cofre fica reservada pra essa compra.
3. Pagamento **detectado** (webhook/polling do servidor) → **entrega automática**: nick e senha na tela na hora, conta marcada vendida. Nada de pedido manual estilo marketplace — fica só o registro em **⚡ Vendas**.
4. ⚠️ Sem o `server.py` com token, não há **detecção real** (o Pix copia e cola usa sua chave real, mas ninguém avisa a loja). Rode o servidor com Mercado Pago (`MP_ACCESS_TOKEN`) pra liberação automática de verdade em loja pública.

## ⚠️ Atenção — limitações deste site

- Este é um site **front-end** (HTML/CSS/JS). Os dados (produtos, pedidos e a senha do dono) ficam salvos no **localStorage do navegador** — ou seja, valem **neste navegador**. Se limpar os dados do navegador, perde tudo (use o **Exportar backup**). Para uma loja online de verdade (clientes em outros aparelhos), é preciso um servidor/banco de dados — me peça que eu adapto.
- A senha do dono é guardada como hash SHA-256, mas como tudo roda no navegador do visitante, a proteção é adequada para uso pessoal/pequeno, não para uma loja pública grande. As senhas das contas do cofre ficam salvas **neste navegador** (precisam estar legíveis pra você entregar ao comprador) — não use esta versão para guardar credenciais valiosas numa loja pública; pra isso é preciso um servidor com criptografia.
- **Aviso de plataforma:** a venda de contas pode violar os Termos de Uso da Roblox e resultar em punição das contas. Considere vender também itens/serviços entregues em jogo.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Estrutura da loja, carrinho, checkout e painel do dono |
| `style.css` | Tema escuro pirata, responsivo |
| `script.js` | Catálogo, filtros, carrinho, pedidos, Pix copia-e-cola, Assistente IA, login do dono e CRUD de produtos |
| `bg-music.js` | Música relaxante de fundo gerada via WebAudio (ambient pad + melodia pentatônica, sem arquivo externo) — botão 🎵 no canto inferior esquerdo, preferência salva |
| `server.py` | Servidor da loja (Python stdlib): serve o site + API Pix do Mercado Pago (`/api/pix/create`, `/api/pix/status`, `/webhook/mercadopago`) p/ detectar o pagamento e liberar a entrega automaticamente |

Os produtos de exemplo (contas Lv. 2550/Gear 5, CDK/TTK, serviços de up/farm) já vêm cadastrados — edite ou exclua pelo painel do dono conforme for colocando seus produtos reais.
