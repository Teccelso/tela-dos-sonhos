# Agente Seguro Deskinnova — especificação de implementação

> Estado: especificação aprovada para orientar a implementação. O agente e as integrações ainda não estão implementados.

## Escopo confirmado

- Repositório de código: `Teccelso/tela-dos-sonhos`, branch `main`.
- Produto: Link Innova / Deskinnova.
- Preservar os módulos existentes de empresas, técnicos, chamados, agenda, materiais, preços e relatórios.
- Plataformas alvo desta etapa: **Windows, Android e iOS**.
- Chamados criados pelo agente devem ficar vinculados somente à empresa à qual o dispositivo foi pareado.
- Anexos de chamados habilitados, reutilizando o armazenamento privado e as regras de acesso existentes.
- Supabase existente: projeto `uwpubdzruggjwkddsdxp`; preservar todos os dados.
- Banco de dados: seguir o fluxo de alteração de schema do Lovable descrito em `AGENTS.md`. Não criar/editar migrations nem executar DDL manualmente.

## Objetivo do produto

Disponibilizar um agente instalável que registre inventário básico dos dispositivos autorizados e permita ao usuário abrir um chamado para a empresa vinculada ao dispositivo. O painel administrativo deve mostrar os dispositivos vinculados e os chamados originados por cada um.

## Experiência do usuário

### Instalação e vínculo

1. Um administrador autenticado escolhe a empresa e solicita um código temporário de pareamento.
2. O código é exibido uma única vez, expira rapidamente e só pode ser usado uma vez.
3. O usuário instala o agente no dispositivo e informa o código.
4. O servidor valida o código e cria uma identidade exclusiva para aquele dispositivo, vinculada à empresa escolhida.
5. O agente mostra empresa, nome do dispositivo, estado da conexão e data da última sincronização.
6. O administrador pode revogar o dispositivo; após a revogação, ele não pode sincronizar inventário nem abrir novos chamados.

### Inventário

Coletar somente informações necessárias ao suporte:
- nome do dispositivo e identificador técnico gerado pelo agente;
- plataforma, versão do sistema operacional e versão do agente;
- fabricante/modelo quando disponível;
- processador, memória e capacidade/uso de armazenamento quando a plataforma permitir;
- endereço IP local apenas se necessário para diagnóstico e com política explícita de retenção;
- última sincronização e estado de saúde do agente.

Não coletar senhas, teclas digitadas, conteúdo de arquivos, histórico de navegação, mensagens, áudio, câmera, capturas de tela ou localização contínua. Não implementar controle remoto nesta etapa.

### Abertura de chamado

1. O usuário informa título, descrição e prioridade.
2. O agente permite anexar arquivos e imagens, sujeitos aos limites e validações do produto.
3. O servidor identifica o dispositivo pela credencial autenticada e deriva a empresa a partir do vínculo salvo no banco.
4. O servidor cria o chamado com empresa e dispositivo; ignora qualquer `company_id` enviado pelo cliente.
5. O usuário recebe o número do chamado e pode acompanhar o status permitido.

A empresa não pode ser escolhida ou alterada pelo usuário dentro do agente. Para mudar de empresa, é necessário novo pareamento autorizado pelo administrador.

## Arquitetura de segurança

### Pareamento e identidade

- Código aleatório com entropia adequada, validade curta, uso único e vínculo a uma empresa autorizada.
- Armazenar no servidor apenas hash do código; consumir o código atomicamente.
- Gerar credencial exclusiva por instalação e armazenar somente hash verificável no servidor.
- Guardar o segredo no armazenamento seguro do sistema operacional; nunca em texto puro no banco, logs ou arquivos de configuração exportáveis.
- Suportar rotação e revogação de credencial.

### API e autorização

- HTTPS obrigatório, validação estrita dos payloads, limites de tamanho, rate limit e proteção contra replay.
- Rotas do agente autenticam a credencial do dispositivo; rotas administrativas exigem sessão de usuário e autorização Master/administrador.
- O backend resolve empresa e dispositivo a partir da credencial, sem confiar em identificadores de empresa enviados pelo agente.
- RLS nas consultas do painel para limitar dados à empresa permitida; não expor tabelas de inventário diretamente ao agente.
- Anexos continuam privados, com autorização baseada no chamado e no dispositivo/usuário autorizado.
- Registrar pareamento, sincronização, abertura de chamado e revogação sem gravar tokens ou conteúdo sensível.

### Privacidade e retenção

- Exibir aviso claro de inventário e finalidade de suporte antes de ativar a coleta.
- Coletar o mínimo necessário, com retenção configurável e exclusão/anonimização conforme política do produto.
- Permitir que o administrador veja o que é coletado e quando ocorreu a última sincronização.

## Considerações por plataforma

### Windows

- Agente instalado como serviço ou aplicativo de bandeja, com inicialização configurável.
- Coleta local de inventário por APIs do sistema, sem privilégios administrativos além dos estritamente necessários.
- Instalador assinado e atualizações assinadas.

### Android

- Aplicativo Android com coleta permitida pelas APIs públicas e permissões explicitamente apresentadas.
- Sincronização em segundo plano sujeita às regras de bateria e execução do Android; usar agendamento de trabalho e permitir sincronização manual.
- Não solicitar permissões de acessibilidade, SMS, chamadas, contatos ou localização para inventário básico.

### iOS

- Aplicativo iOS com inventário limitado às APIs públicas permitidas pela Apple.
- O iOS restringe serviços persistentes e coleta ampla de hardware; sincronização em segundo plano não é garantida e deve usar os mecanismos oficiais do sistema.
- Não prometer monitoramento contínuo, execução permanente ou controle remoto em dispositivos iOS comuns. Recursos adicionais de gestão dependem de MDM e políticas corporativas compatíveis.

## Contrato de operações do servidor

- `create-device-pairing`: usuário autorizado gera código temporário para empresa permitida.
- `pair-device`: agente troca código válido por identidade e credencial individual; invalidação atômica.
- `submit-device-inventory`: autentica dispositivo ativo, valida campos e grava snapshot.
- `device-heartbeat`: atualiza última comunicação e versão do agente.
- `create-device-ticket`: deriva empresa do dispositivo autenticado, valida campos, cria chamado vinculado.
- `manage-device`: painel autorizado lista, renomeia, revoga e reativa dispositivos.
- `upload-device-ticket-attachment`: reutiliza o fluxo privado de anexos do chamado, sem tornar o bucket público.

Os nomes acima são contratos propostos, não funções já existentes.

## Modelo de dados proposto

A ser criado exclusivamente pelo fluxo de schema do Lovable, após revisão das tabelas e políticas atuais:

- `managed_devices`: empresa, nome, plataforma, versão do SO/agente, estado, último contato, hash da credencial, pareamento e revogação.
- `device_pairing_codes`: hash do código, empresa, validade, consumo e administrador solicitante.
- `device_inventory_snapshots`: snapshots versionados dos atributos permitidos.
- Referência opcional `tickets.device_id`: dispositivo que originou o chamado.

Usar UUID, índices por empresa/dispositivo/data, RLS e retenção definida. Nenhum segredo em texto puro. Não executar DDL manual nem adicionar migrations neste repositório.

## Plano de entrega

### Fase 1 — revisão do backend e schema
- Revisar as tabelas atuais de empresas, perfis, chamados e anexos.
- Revisar RLS e papéis existentes antes de propor novas tabelas.
- Aplicar schema e políticas pelo fluxo de schema do Lovable, sem migrations manuais.
- Testar isolamento entre empresas, expiração/reuso de código e revogação.

### Fase 2 — serviços de dispositivo
- Implementar pareamento, credencial individual, heartbeat, inventário e revogação.
- Validar payloads e auditar operações sem expor segredos.

### Fase 3 — painel administrativo
- Área Inventário com pesquisa, filtros por empresa/plataforma/status, última comunicação e detalhe do dispositivo.
- Histórico de snapshots e ações de renomear/revogar.
- Atalho para chamados vinculados ao dispositivo.

### Fase 4 — agentes por plataforma
- Windows: serviço/aplicativo de bandeja e instalador assinado.
- Android: aplicativo com sincronização agendada e manual.
- iOS: aplicativo compatível com as limitações de background e APIs públicas.

### Fase 5 — chamados e anexos
- Abertura de chamados pelo agente com empresa derivada exclusivamente do vínculo do dispositivo.
- Anexos privados associados ao chamado e validação de tipo/tamanho.
- Atualização do status para o usuário conforme permissões existentes.

### Fase 6 — testes e distribuição
- Testar isolamento multiempresa, credenciais inválidas/revogadas, código expirado/reutilizado, rede instável e anexos.
- Validar cada plataforma em dispositivos reais.
- Executar `npm run lint`, `npm test` e `npm run build`.
- Distribuir instaladores e aplicativos após assinatura, revisão de privacidade e validação.

## Critérios de aceite

- Um dispositivo só cria chamados para a empresa vinculada no servidor.
- Nenhum identificador de empresa enviado pelo cliente pode alterar o vínculo.
- Revogação bloqueia sincronização e abertura de novos chamados.
- Credenciais não são recuperáveis do banco e não aparecem em logs.
- Inventário limita-se aos campos declarados e permitidos em cada plataforma.
- Anexos permanecem privados e respeitam as regras do chamado.
- Chamados atuais, técnicos, agenda e demais módulos continuam funcionando.
- O comportamento em segundo plano de Android e iOS é descrito com precisão, sem prometer execução contínua não permitida pelo sistema.
