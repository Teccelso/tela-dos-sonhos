# Agente Seguro Deskinnova — plano de implementação

> Estado: cadastro manual de dispositivos foi implementado no painel e o instalador Windows coleta inventário local. A sincronização remota do agente ainda depende do backend seguro e não deve ser considerada pronta.

## Decisões confirmadas
- Repositório: `Teccelso/tela-dos-sonhos`, branch principal `main`.
- GitHub é a fonte principal para código, migrations e instaladores.
- Supabase: projeto `uwpubdzruggjwkddsdxp`.
- Preservar os módulos existentes de empresas, técnicos, chamados, agenda, materiais, preços e relatórios.
- Chamados criados pelo agente devem ficar vinculados à empresa derivada do dispositivo pareado.
- Plataformas previstas: Windows, Android e iOS, respeitando as limitações de cada sistema.

## Segurança e privacidade
- Pareamento por código aleatório, temporário, de uso único; o banco armazena somente o hash.
- Cada instalação recebe credencial individual; o banco armazena somente o hash da credencial.
- O segredo do dispositivo deve ficar no armazenamento protegido do sistema operacional.
- O backend deriva empresa e dispositivo da credencial autenticada. Nunca confia em `company_id` ou `device_id` enviados pelo agente.
- Revogação bloqueia heartbeat, inventário e abertura de chamados.
- RLS limita as consultas do painel à Master ou ao administrador da empresa.
- O agente não recebe acesso direto às tabelas nem a chave service role.
- Não coletar senhas, teclas, conteúdo de arquivos, navegação, mensagens, áudio, câmera, capturas de tela ou localização contínua.

## Cadastro manual entregue nesta etapa
- O painel permite cadastrar equipamento por empresa, nome, plataforma, versão do sistema, fabricante e modelo.
- Registros manuais são marcados com `enrollment_method = 'manual'` e não recebem credencial de agente.
- A migration permite `credential_hash` nulo exclusivamente para cadastros manuais e adiciona política RLS de inserção para Master/administrador da empresa, bloqueando técnicos.
- Os dispositivos já pareados continuam com `enrollment_method = 'agent'` e credencial obrigatória.

## Modelo de dados versionado
- `managed_devices`: dispositivos pareados ou cadastrados manualmente, empresa, plataforma, versões, hash da credencial, origem e status.
- `device_pairing_codes`: hash do código, empresa, administrador solicitante, expiração e consumo.
- `device_inventory_snapshots`: snapshots mínimos, com vínculo composto dispositivo/empresa.
- `tickets.device_id`: referência opcional ao dispositivo de origem, com integridade de empresa garantida por chave estrangeira composta.

A migration de cadastro manual deve ser aplicada e validada no Supabase antes de usar o botão em produção. Não apagar ou recriar tabelas existentes.

## Agente Windows
- Instalador de um clique: `agent/windows/Instalar-Agente-TecOS.bat` (baixa e inicia o PowerShell com elevação UAC).\n- Script principal: `agent/windows/Install-Deskinnova-Agent.ps1`.
- Coletor: `agent/windows/Collect-Inventory.ps1`.
- Instala tarefa agendada no início do Windows e salva `%ProgramData%\Deskinnova\inventory.json`.
- A remoção do agente preserva o último inventário local.
- Esta versão não sincroniza com o painel. O próprio painel informa essa limitação ao usuário.

## Backend ainda necessário para sincronização automática
Rotas previstas para Edge Functions: `create-device-pairing`, `pair-device`, `submit-device-inventory`, `device-heartbeat`, `create-device-ticket` e `manage-device`. Essas rotas só devem ser consideradas prontas após implementação, testes e deploy.

## Critérios de aceite
- Isolamento entre empresas comprovado por testes RLS.
- Códigos expirados, consumidos ou inválidos não pareiam.
- Credenciais revogadas não sincronizam nem abrem chamados.
- Nenhum segredo aparece em logs ou no banco em texto puro.
- Chamados atuais e módulos existentes permanecem funcionais.
- `npm run lint`, `npm test` e `npm run build` passam.
