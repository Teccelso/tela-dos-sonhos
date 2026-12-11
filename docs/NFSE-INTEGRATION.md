# Integração NFS-e Nacional — Tela dos Sonhos

## Estado atual

O módulo existente prepara configurações e rascunhos, mas **não transmite NFS-e**. Nenhum documento deve ser exibido como autorizado sem resposta oficial da SEFIN Nacional.

Prestador informado para esta implantação:
- CNPJ: 67.030.362/0001-04
- Município: São Paulo/SP
- Regime: Simples Nacional
- Certificado disponível: e-CNPJ A1
- Inscrição Municipal: pendente de confirmação
- Código informado pelo usuário: 01.07.01 (validar enquadramento e item da lista de serviços antes de emitir)

## APIs oficiais consultadas

Documentação oficial de APIs (endereços e versões):
https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao

- Produção restrita / homologação SEFIN Nacional: https://sefin.producaorestrita.nfse.gov.br/API/SefinNacional/docs/index
- Produção SEFIN Nacional v1.01: https://sefin.nfse.gov.br/SefinNacional/docs/index
- Produção SEFIN Nacional v1.02: https://sefin.nfse.gov.br/v2/docs/index
- ADN produção restrita: https://adn.producaorestrita.nfse.gov.br/docs/index.html
- Parâmetros municipais produção restrita: https://adn.producaorestrita.nfse.gov.br/parametrizacao/docs/index.html

A documentação oficial mantém versões paralelas em produção. A versão/layout deve ser selecionada conforme a documentação vigente e os parâmetros municipais; não fixar endpoint de produção sem essa verificação.

## Requisitos para emissão automatizada

1. Confirmar a Inscrição Municipal e os dados cadastrais no cadastro fiscal municipal/CNC.
2. Confirmar que o certificado A1 corresponde ao CNPJ emissor e que está válido, com cadeia ICP-Brasil e usos exigidos pela documentação.
3. Implementar armazenamento do PFX e senha exclusivamente em cofre/segredo do backend, nunca no frontend, em tabela acessível pelo PostgREST, no Git ou em logs.
4. Implementar extração da chave privada/certificado, assinatura XML enveloped conforme o XSD/regra da versão escolhida e autenticação TLS exigida pela SEFIN.
5. Gerar DPS conforme Anexo I e validar XML contra XSD oficial antes do envio.
6. Transmitir em produção restrita, consultar o resultado e validar autorização/rejeição.
7. Persistir chave de acesso, número, XML autorizado e eventos. PDF/DANFSe deve ser gerado a partir do XML oficial autorizado.
8. Só habilitar produção após testes e validação fiscal/contábil.

## Fluxo de aplicação

- Preparar rascunho com tomador, serviço, competência, município de incidência e valores.
- Validar campos obrigatórios e dados fiscais.
- Gerar DPS determinística com chave de idempotência para evitar emissão duplicada.
- Assinar e transmitir no backend.
- Registrar protocolo/retorno e consultar até estado final.
- Em caso de timeout, consultar pelo identificador antes de reenviar; nunca repetir cegamente um POST.
- Cancelamento/substituição devem ser eventos explícitos e auditados.

## Segurança e limites

- Não enviar o arquivo .pfx ou a senha pelo chat, e-mail, formulário público ou issue.
- Não adicionar certificado, senha, chave privada ou token ao repositório.
- Não armazenar segredo na tabela de configurações NFS-e.
- O certificado A1 informado é compatível em princípio; a compatibilidade real depende de cadeia, extensões e correspondência com o CNPJ.
- A inscrição municipal não foi informada. O código de serviço 01.07.01 também precisa ser confirmado com o cadastro tributário da empresa.
- A estrutura atual do projeto não contém função backend de emissão NFS-e nem implementação de assinatura XML. Portanto, esta documentação e a trilha de auditoria não equivalem à integração operacional.

## Referências

- Documentação atual e XSD: https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual/
- APIs produção restrita/produção: https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao
- FAQ oficial sobre certificado, assinatura e API: https://www.gov.br/nfse/pt-br/perguntas-frequentes/teste-do-perguntas
- Nota Fiscal Paulistana — migração do Simples Nacional para o padrão nacional: https://notadomilhao.sf.prefeitura.sp.gov.br/noticias/migracao-de-contribuintes-do-simples-nacional-para-o-ambiente-nacional/
