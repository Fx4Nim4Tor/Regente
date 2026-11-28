# App de criação falso com janela de verdade (H27, testes no Windows): faz o papel do FilmCraft
# aberto. Abre o canal de controle (só aceita a conexão, como prova de vida) e uma janela que mostra
# um contador mudando (para a captura ter quadros novos) e o último clique e tecla que recebeu.
# Argumentos crus: o PowerShell leria "--control" como nome de parâmetro.
$port = [int]$args[[array]::IndexOf([string[]]$args, '--control') + 1]
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(System.IntPtr v);' -Name Dpi -Namespace Fake
[Fake.Dpi]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
$listener.Start()
$form = New-Object System.Windows.Forms.Form
$form.Text = 'FakeCraft'
$form.StartPosition = 'Manual'
$form.Location = New-Object System.Drawing.Point(120, 120)
$form.ClientSize = New-Object System.Drawing.Size(900, 500)
$form.BackColor = [System.Drawing.Color]::FromArgb(40, 30, 70)
$label = New-Object System.Windows.Forms.Label
$label.Dock = 'Fill'
$label.ForeColor = [System.Drawing.Color]::White
$label.Font = New-Object System.Drawing.Font('Segoe UI', 28)
$label.TextAlign = 'MiddleCenter'
$label.Text = 'FakeCraft'
$form.Controls.Add($label)
$script:n = 0
$script:last = ''
$label.Add_MouseDown({ param($s, $e) $script:last = "clique $($e.X),$($e.Y)" })
$form.KeyPreview = $true
$form.Add_KeyDown({ param($s, $e) $script:last = "tecla $($e.KeyCode)" })
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 100
$timer.Add_Tick({
  $script:n++
  if ($listener.Pending()) { $listener.AcceptTcpClient().Close() }
  $label.Text = "FakeCraft $($script:n)`n$($form.ClientSize.Width)x$($form.ClientSize.Height) $script:last"
})
$timer.Start()
[System.Windows.Forms.Application]::Run($form)
$listener.Stop()
