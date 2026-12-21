# Integração NFS-e Nacional — TecOS

## Escopo desta etapa

- Consulta autenticada dos parâmetros do convênio do município de São Paulo (IBGE 3550308).
- A consulta é executada no backend, em Produção Restrita, pela API de Parametrização do ADN.
- A Edge Function valida a sessão e confere a associação do usuário à tabela \`master_admins\` antes de consultar o serviço externo.
- Nenhum certificado, senha, token ou chave de serviço é enviado ao navegador ou versionado no Git.

## Endpoint consultado

\`GET https://adn.producaorestrita.nfse.gov.br/parametrizacao/3550308/convenio\`

Documentação oficial:
https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao

## Limites desta etapa

Esta etapa **não transmite DPS e não emite NFS-e**. Ainda são necessários:
- validação da Inscrição Municipal/CCM e habilitação do CNPJ;
- confirmação do código nacional completo e da correlação municipal vigente;
- implementação e validação da assinatura XML da DPS;
- autenticação mTLS com o certificado A1 e senha mantida em segredo do servidor;
- testes de emissão, consulta e eventos em Produção Restrita.

A emissão para empresa ME/EPP optante pelo Simples Nacional deve seguir o Emissor Nacional/API, conforme as orientações oficiais vigentes. Não habilitar produção antes de concluir homologação e revisão fiscal.
