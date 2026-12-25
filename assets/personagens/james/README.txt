Mortal-Kode / TADS Edition - James (skin principal)

Conteúdo:
- portrait.png: retrato para a grade de seleção e o HUD da luta.
- preview.png: arte ampliada com fundo transparente.
- Uma pasta por animação, com frames PNG numerados e fundo transparente.
- projectile/: a salada em chamas do especial, em 2 frames.
- spritesheet_original.png: prancha original para conferência.
- skins/dourado/: o visual de polo branca e jeans (skin secundária).

Observação:
- A prancha não tem a linha DEFEAT. Os frames defeat/01 a 04 reaproveitam os de hurt, e o defeat/05 (caído) foi montado à parte com a roupa desta skin.

Padrão dos frames:
- Altura fixa de 384 px em todas as animações (3x o TARGET_HEIGHT de 128 do renderer.js, para telas até 1920x1080).
- Pés na base da imagem e quadril no centro horizontal, para o lutador não pular de lugar entre frames.

Quantidade:
idle 4 | walk 6 | jump 5 | crouch 5 | punch 6 | kick 5
special 4 | block 4 | hurt 5 | victory 5 | defeat 5 | projectile 2
