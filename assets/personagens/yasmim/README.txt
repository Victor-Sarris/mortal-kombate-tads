Mortal-Kode / TADS Edition - Yasmim (skin principal: jeans, tênis e blusa terracota)

Conteúdo:
- portrait.png: retrato para a grade de seleção e o HUD da luta.
- preview.png: arte ampliada com fundo transparente.
- Uma pasta por animação, com frames PNG numerados e fundo transparente.
- projectile/: o cometa de energia vermelha do especial, em 2 frames.
- spritesheet_original.png: prancha original para conferência.
- skins/karate/: o visual anterior (skin secundária).

Observação:
- O rosto vem do corpo inteiro da prancha, porque nas poses pequenas ele não tem definição.

Padrão dos frames:
- Altura fixa de 384 px em todas as animações (3x o TARGET_HEIGHT de 128 do renderer.js, para telas até 1920x1080).
- Pés na base da imagem e quadril no centro horizontal, para a lutadora não pular de lugar entre frames.
- Escala corrigida por animação: na prancha o personagem muda de tamanho de uma linha para outra.

Quantidade:
idle 4 | walk 6 | jump 5 | crouch 5 | punch 6 | kick 5
special 4 | block 4 | hurt 5 | victory 5 | defeat 5 | projectile 2
