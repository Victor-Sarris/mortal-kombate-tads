Mortal-Kode / TADS Edition - Sarrís, skin "Mascarado"

Conteúdo:
- portrait.webp: retrato para a grade de seleção e o HUD da luta.
- preview.webp: arte ampliada com fundo transparente.
- Uma pasta por animação, com frames WebP numerados e fundo transparente.
- projectile/: a energia do especial.
- uppercut/, hook/, taunt/, lowkick/, axe/ e sweep/: golpes montados a partir das poses da prancha.
- spritesheet_original.png: prancha original para conferência.

Padrão dos frames:
- Altura de 384 px (3x o TARGET_HEIGHT de 128 do renderer.js). Alguns frames são mais altos, para caber braço ou espada erguidos: o jogo alinha pela base, então o tamanho do lutador não muda.
- Pés na base da imagem e quadril no centro horizontal.
- Escala corrigida por animação: na prancha o personagem muda de tamanho de uma linha para outra.

Quantidade:
idle 5 | walk 6 | jump 5 | crouch 5 | punch 6 | kick 5
special 5 | block 4 | hurt 5 | victory 5 | defeat 5 | projectile 1
uppercut 3 | hook 2 | taunt 2 | lowkick 2 | axe 2 | sweep 3
