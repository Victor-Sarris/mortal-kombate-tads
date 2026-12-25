Mortal-Kode / TADS Edition - James

Conteúdo:
- portrait.png: retrato para a grade de seleção, desenhado em pixel art a partir de uma foto.
- preview.png: arte ampliada com fundo transparente.
- Uma pasta por animação, com frames PNG numerados e fundo transparente.
- projectile/: bola de energia em 2 frames (o motor ainda não usa projétil).
- spritesheet_original.png: prancha com todas as animações para conferência.

Origem:
- Rosto e cabelo desenhados para o James. As poses do corpo vêm das do Isac, com outra roupa e outra cor de energia.

Padrão dos frames:
- Altura fixa de 384 px em todas as animações (3x o TARGET_HEIGHT de 128 do renderer.js, para telas até 1920x1080).
- Pés na base da imagem e quadril no centro horizontal, para o lutador não pular de lugar entre frames.

Quantidade:
idle 4 | walk 6 | jump 5 | crouch 5 | punch 6 | kick 5
special 4 | block 4 | hurt 5 | victory 5 | defeat 5 | projectile 2
