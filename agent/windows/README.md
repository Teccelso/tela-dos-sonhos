# Agente de Inventário TecOS para Windows

Instalador inicial para Windows 10/11 x64.

## Instalação

1. Baixe e execute `Instalar-Agente-TecOS.bat` (ele baixa o instalador oficial e solicita a permissão de administrador).
2. Se preferir, baixe `Install-Deskinnova-Agent.ps1`, abra o PowerShell como administrador e execute o script. Se necessário, libere a execução apenas para esse processo:
   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Deskinnova-Agent.ps1
   ```
4. O instalador baixa o coletor oficial do repositório, registra uma tarefa para executar na inicialização e realiza a primeira coleta.

O inventário local fica em:

`%ProgramData%\Deskinnova\inventory.json`

## O que é coletado

- Nome do computador, fabricante e modelo.
- Versão do BIOS.
- Edição, versão, build e arquitetura do Windows.
- Processador e quantidade de processadores lógicos.
- Memória RAM total.
- Capacidade e espaço livre dos discos locais.

O agente não coleta arquivos pessoais, senhas, teclas digitadas, histórico de navegação, áudio, câmera ou localização.

## Remoção

Execute no PowerShell como administrador:

```powershell
.\Install-Deskinnova-Agent.ps1 -Uninstall
```

A remoção exclui a tarefa agendada e os arquivos do agente, mas preserva o último inventário em `%ProgramData%\Deskinnova`.

## Limitação importante desta versão

Esta versão instala e executa a coleta local. Ela **ainda não envia automaticamente os dados ao painel**. O painel oferece cadastro manual de dispositivos no Supabase, mas a sincronização remota do agente depende das Edge Functions seguras de pareamento, heartbeat e envio de inventário. Não informe credenciais do Supabase no computador monitorado e não tente gravar diretamente nas tabelas do banco.
