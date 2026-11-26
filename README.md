# TechStore — loja virtual com Pix

## O que já está implementado
- Catálogo com seis produtos e fotografias externas.
- Página individual de detalhes para cada produto em `public/produtos/`.
- Formas demonstrativas: cartão de crédito, cartão de débito, boleto e dinheiro na entrega. Essas opções geram apenas um pedido fictício e não cobram nem emitem documentos financeiros.
- Busca e filtros por categoria.
- Carrinho com quantidade, remoção e total.
- Formulário de pagador (nome, e-mail e CPF).
- Backend Node.js/Express que cria cobrança Pix usando a API do Mercado Pago.
- QR Code, código Pix copia e cola e link de pagamento retornados pela API.
- Consulta periódica do status do pagamento.

## Importante: para receber pagamentos reais
Esta versão é uma base funcional de integração, mas não pode gerar cobranças reais até que você crie uma conta de vendedor no Mercado Pago e configure as credenciais. Não existe uma conta/provedor conectado neste momento.

1. Crie/acesse uma conta Mercado Pago e habilite o recebimento como vendedor.
2. No painel de desenvolvedores do Mercado Pago, crie uma aplicação e obtenha as credenciais de teste primeiro.
3. Copie `.env.example` para `.env` e coloque o Access Token no servidor. Nunca publique o `.env`.
4. Configure `BASE_URL` com a URL HTTPS pública do servidor quando fizer deploy.
5. Cadastre a URL de notificação `/api/mercadopago-webhook` nas configurações de Webhooks da aplicação.
6. Teste o fluxo com credenciais/usuários de teste antes de usar credenciais de produção.

## Executar localmente
Requer Node.js 18 ou superior.

```bash
npm install
cp .env.example .env
# Edite .env e preencha MP_ACCESS_TOKEN e BASE_URL
npm start
```

Abra http://localhost:3000

Sem `MP_ACCESS_TOKEN`, a loja, páginas de produto, carrinho e formas de pagamento demonstrativas funcionam. A opção Pix informa que a integração ainda não foi configurada.

## Segurança e produção
- O token fica apenas no backend.
- O servidor recalcula os valores com base no catálogo local; não confia nos preços do navegador.
- A confirmação do pedido deve sempre depender de consulta autenticada à API do provedor, não apenas da tela do cliente ou do webhook.
- Antes de vender de verdade, implemente persistência de pedidos em banco de dados, validação completa de CPF/e-mail, proteção contra abuso/rate limiting, política de privacidade, termos, política de entrega/devolução, gestão de estoque e logs.
- O webhook deste projeto recebe notificações e responde 200 para demonstração. Em produção, valide a assinatura/autenticidade conforme a documentação do Mercado Pago e atualize o pedido persistido após consultar o pagamento.
- Não colete dados de cartão no seu site. O projeto usa Pix e o Mercado Pago processa a cobrança.

Os preços, o catálogo e os contatos são ilustrativos. As fotos são carregadas de URLs externas do Unsplash e precisam ser verificadas quanto a licença/uso comercial antes de publicar.
