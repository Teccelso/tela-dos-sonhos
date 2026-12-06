# Agente Seguro Deskinnova — plano de implementação

> Estado: implementação iniciada no GitHub. O instalador Windows já possui uma etapa local de coleta; a sincronização com o painel depende da implantação e validação do backend.

## Decisões confirmadas
- Repositório: `Teccelso/tela-dos-sonhos`, branch `main`.
- GitHub é a fonte principal para código, migrations e instaladores.
- Supabase: projeto `uwpubdzruggjwkddsdxp`.
- Preservar os módulos existentes de empresas, técnicos, chamados, agenda, materiais, preços e relatórios.
- Chamados criados pelo agente ficam vinculados à empresa derivada do dispositivo pareado.
- Plataformas previstas: Windows, Android e iOS, respeitando as limitações de cada sistema.
- Anexos permanecem privados e associados ao chamado.

## Segurança e privacidade
- Pareamento por código aleatório, temporário, de uso único; o banco armazena somente o hash.
- Cada instalação recebe credencial individual; o banco armazena somente o hash da credencial.
- O segredo do dispositivo deve ficar no armazenamento protegido do sistema operacional.
- O backend deriva empresa e dispositivo da credencial autenticada. Nunca confia em `company_id` ou `device_id` enviados pelo agente.
- Revogação bloqueia heartbeat, inventário e abertura de chamados.
- RLS limita as consultas do painel a Master ou administrador da empresa.
- O agente não recebe acesso direto às tabelas nem a chave service role.
- Não coletar senhas, teclas, conteúdo de arquivos, navegação, mensagens, áudio, câmera, capturas de tela ou localização contínua.

## Modelo de dados versionado
A migration inicial cria:
- `managed_devices`: dispositivos pareados, empresa, plataforma, versões, hash da credencial, status e último contato.
- `device_pairing_codes`: hash do código, empresa, administrador solicitante, expiração e consumo.
- `device_inventory_snapshots`: snapshots mínimos, com vínculo composto dispositivo/empresa.
- `tickets.device_id`: referência opcional ao dispositivo de origem, com integridade de empresa garantida por chave estrangeira composta.

A migration não deve ser aplicada automaticamente a produção sem revisão e teste. Executar localmente, validar RLS e só então publicar.

## Contrato do agente
1. Administrador autorizado gera código de pareamento para uma empresa.
2. Agente troca o código por credencial individual; código é consumido atomicamente.
3. Agente envia heartbeat e inventário mínimo usando HTTPS.
4. Backend valida credencial ativa, deriva empresa e registra snapshot.
5. Usuário abre chamado; backend cria ticket com empresa e dispositivo obtidos do vínculo autenticado.
6. Master/administrador pode consultar, renomear e revogar dispositivos.

Rotas previstas para Edge Functions: `create-device-pairing`, `pair-device`, `submit-device-inventory`, `device-heartbeat`, `create-device-ticket` e `manage-device`. Essas rotas só devem ser consideradas prontas após implementação, testes e deploy.

## Agentes por plataforma
- Windows: coletor/instalador existente como etapa inicial; falta pareamento e sincronização autenticada.
- Android: aplicativo com permissões explícitas e sincronização agendada/manual.
- iOS: aplicativo limitado às APIs públicas e regras de execução em segundo plano; não prometer monitoramento contínuo.

## Critérios de aceite
- Isolamento entre empresas comprovado por testes RLS.
- Códigos expirados, consumidos ou inválidos não pareiam.
- Credenciais revogadas não sincronizam nem abrem chamados.
- Nenhum segredo aparece em logs ou no banco em texto puro.
- Chamados atuais e módulos existentes permanecem funcionais.
- `npm run lint`, `npm test` e `npm run build` passam.
