# Deskinnova Agent para Windows

Pacote inicial Windows 10/11 x64 para coleta local.

- Coleta computador, fabricante/modelo, BIOS, Windows, CPU, RAM e discos.
- Salva em `%ProgramData%\Deskinnova\inventory.json`.
- Executa no inicio do Windows por tarefa agendada.
- Nao coleta arquivos pessoais, senhas, teclas, historico, audio, camera ou localizacao.

Instale em PowerShell como Administrador: ` .\Install-Agent.ps1 `

Remova em PowerShell como Administrador: ` .\Install-Agent.ps1 -Uninstall `

A remocao preserva o ultimo inventario. **Esta versao ainda nao sincroniza com o painel.** Pareamento, credencial individual e API segura multiempresa precisam ser implementados e validados no backend antes de transmitir dados.

O workflow do GitHub Actions gera o EXE e publica como artefato da execucao.
