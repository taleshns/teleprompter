# TalesPrompter — Teleprompter PWA para Tablet

Aplicativo web instalável (PWA) de teleprompter inspirado no **Teleprompter - VILO**, otimizado para tablets Android e iPadOS. Funciona offline após a primeira abertura e não exige nenhuma instalação complexa ou build.

## Recursos Principais

- **Biblioteca e Editor de Roteiros**: organize roteiros por pastas (*YouTube*, *Reels / Shorts*, *Aulas*, *Apresentações*), crie com modelos estruturados, importe/exporte `.txt`, `.md` ou backup `.json`, e insira marcações visuais (`[PAUSA]`, `[SORRIA]`, `[OLHE PARA A LENTE]`).
- **Modo Somente Prompter**: rolagem sub-pixel suave, controle de velocidade em tempo real, tamanho de fonte, margens, espaçamento, cores personalizadas, linha guia de leitura e máscara de foco.
- **Modo Câmera + Prompter (Gravação ao Vivo)**: abre a câmera frontal/traseira com o bloco de texto flutuante, translúcido, arrastável e redimensionável para posicionar colado na lente do tablet, com guias de enquadramento (`9:16`, `16:9`, `1:1`) e gravação de vídeo com download imediato.
- **Modo Espelho (H / V)**: inverte o texto horizontal ou verticalmente para uso com vidros refletores (rigs físicos de teleprompter).
- **Rolagem Ativada por Voz**: usa o microfone localmente para rolar apenas enquanto você fala e pausar automaticamente nas pausas.
- **Tela sempre acesa (Wake Lock)**, **Tela Cheia**, gestos táteis e suporte a teclado / controle Bluetooth / pedal.

## Como abrir e instalar no Tablet

1. **Pelo computador na mesma rede Wi-Fi**:
   ```bash
   python -m http.server 8080
   ```
   Abra no tablet o endereço `http://<IP-DO-SEU-PC>:8080`.
   > **Nota sobre Câmera e PWA no tablet**: navegadores móveis liberam Câmera, Microfone e instalação PWA em `localhost` ou em conexões **HTTPS** (ex.: publicando gratuitamente no GitHub Pages, Netlify, Cloudflare Pages ou Vercel).

2. **Instalar como App no Tablet**:
   - **Android (Chrome)**: Menu `⋮` → *Instalar aplicativo* / *Adicionar à tela inicial*.
   - **iPad (Safari)**: Botão *Compartilhar* → *Adicionar à Tela de Início*.
