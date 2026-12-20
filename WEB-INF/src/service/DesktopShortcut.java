package service;

import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.*;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import javax.imageio.ImageIO;

/** 登録画像からWindows用アイコンと、利用者自身が実行する追加ツールを作成する。 */
public final class DesktopShortcut {
	private DesktopShortcut() { }

	/** アイコンは正方形へ収め、透過を保持した32bit BMP形式のICOへ変換する。 */
	public static byte[] icon(byte[] png) throws IOException {
		BufferedImage source = png == null ? null : ImageIO.read(new ByteArrayInputStream(png));
		BufferedImage image = new BufferedImage(64, 64, BufferedImage.TYPE_INT_ARGB);
		Graphics2D g = image.createGraphics();
		try {
			g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
			if (source != null) {
				double scale = Math.min(64.0 / source.getWidth(), 64.0 / source.getHeight());
				int w = Math.max(1, (int)Math.round(source.getWidth()*scale));
				int h = Math.max(1, (int)Math.round(source.getHeight()*scale));
				g.drawImage(source, (64-w)/2, (64-h)/2, w, h, null);
			} else {
				// 未登録の場合だけ既定アイコンを使用する。登録画像の配色や形状は変更しない。
				g.setColor(new Color(0x0878e8)); g.fillRoundRect(2,2,60,60,14,14);
				g.setColor(Color.WHITE); g.setFont(new Font(Font.SANS_SERIF,Font.BOLD,36)); g.drawString("W",12,46);
			}
		} finally { g.dispose(); }
		int pixels=64*64*4, mask=64*8, bitmap=40+pixels+mask;
		ByteBuffer out=ByteBuffer.allocate(22+bitmap).order(ByteOrder.LITTLE_ENDIAN);
		out.putShort((short)0).putShort((short)1).putShort((short)1);
		out.put((byte)64).put((byte)64).put((byte)0).put((byte)0).putShort((short)1).putShort((short)32).putInt(bitmap).putInt(22);
		out.putInt(40).putInt(64).putInt(128).putShort((short)1).putShort((short)32).putInt(0).putInt(pixels+mask);
		out.putInt(0).putInt(0).putInt(0).putInt(0);
		for(int y=63;y>=0;y--) for(int x=0;x<64;x++) out.putInt(image.getRGB(x,y));
		for(int y=63;y>=0;y--) for(int x=0;x<64;x+=8) {
			int bits=0;
			for(int bit=0;bit<8;bit++) if((image.getRGB(x+bit,y)>>>24)==0) bits|=1<<(7-bit);
			out.put((byte)bits);
		}
		return out.array();
	}

	/** 設定値はJSONのまま扱い、アプリ名・URLを実行コマンドへ連結しない。管理者権限は不要。 */
	public static String installer() {
		String script = """
			$ErrorActionPreference='Stop'
			try {
			  $source=(Get-Location).Path
			  $config=Get-Content -LiteralPath (Join-Path $source 'shortcut.json') -Raw -Encoding UTF8 | ConvertFrom-Json
			  if($config.key -notmatch '^app-[0-9]+-(normal|tomcat)$'){throw 'Invalid application key'}
			  $uri=[Uri]$config.url
			  if(-not $uri.IsAbsoluteUri -or $uri.Scheme -notin @('http','https') -or $uri.UserInfo){throw 'Invalid URL'}
			  $name=([string]$config.name -replace '[<>:"/\\\\|?*\\x00-\\x1f]','_').Trim().TrimEnd('.')
			  if(-not $name){$name='WorkHub App'}
			  if($name -match '^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])($|\\.)'){$name='app_'+$name}
			  if($name.Length -gt 80){$name=$name.Substring(0,80)}
			  $folder=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ('WorkHub\\Shortcuts\\'+$config.key)
			  New-Item -ItemType Directory -Path $folder -Force | Out-Null
			  $hash=(Get-FileHash -LiteralPath (Join-Path $source 'icon.ico') -Algorithm SHA256).Hash.Substring(0,16)
			  $icon=Join-Path $folder ('icon-'+$hash+'.ico')
			  Copy-Item -LiteralPath (Join-Path $source 'icon.ico') -Destination $icon -Force
			  $desktop=[Environment]::GetFolderPath('DesktopDirectory')
			  $suffix=if($config.key.EndsWith('-tomcat')){' (Tomcat)'}else{''}
			  $shell=New-Object -ComObject WScript.Shell
			  $linkPath=Join-Path $desktop ($name+$suffix+'.lnk')
			  if((Test-Path -LiteralPath $linkPath) -and -not $shell.CreateShortcut($linkPath).IconLocation.StartsWith($folder+'\\',[StringComparison]::OrdinalIgnoreCase)) {
			    $linkPath=Join-Path $desktop ($name+$suffix+' (WorkHub).lnk')
			  }
			  if((Test-Path -LiteralPath $linkPath) -and -not $shell.CreateShortcut($linkPath).IconLocation.StartsWith($folder+'\\',[StringComparison]::OrdinalIgnoreCase)){throw 'A different shortcut with the same name already exists'}
			  $link=$shell.CreateShortcut($linkPath)
			  $link.TargetPath=Join-Path $env:WINDIR 'explorer.exe'
			  $link.Arguments='"'+$uri.AbsoluteUri+'"'
			  $link.IconLocation=$icon+',0'
			  $link.Description=[string]$config.name
			  $link.Save()
			  Write-Host ('Created: '+$linkPath)
			} catch { Write-Host ('Failed: '+$_.Exception.Message); exit 1 }
			""";
		// 実行ポリシーを変更せず、固定ツール本体だけをWindows標準PowerShellへ渡す。
		String encoded=Base64.getEncoder().encodeToString(script.getBytes(StandardCharsets.UTF_16LE));
		return "@echo off\r\npushd \"%~dp0\"\r\npowershell.exe -NoProfile -EncodedCommand "+encoded+"\r\npopd\r\npause\r\n";
	}
}
