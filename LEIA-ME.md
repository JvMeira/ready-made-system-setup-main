# One Piece RPG — pacote corrigido

Este pacote preserva o sistema enviado e corrige o salvamento das fichas, a troca da ficha ativa, a sincronização entre jogador e Mestre, a criação e exclusão de fichas e as permissões de acesso. Também reduz gravações repetidas para consumir menos a cota do Firestore.

## Arquivos que devem acompanhar a página

Envie estes arquivos juntos para a mesma pasta do seu site, substituindo as versões antigas:

- `index.html`
- `firebaseConfig.js`
- `firebase-sync.js`
- `campanhaService.js`
- `sheet-state.js` — arquivo novo, necessário para comparar alterações sem apagar ajustes feitos por outra pessoa.

Não mantenha uma segunda cópia antiga desses arquivos sendo carregada pela página.

## Instalação

1. Faça uma cópia de segurança dos arquivos atuais e, pelo próprio sistema, exporte uma cópia das campanhas antes de substituir qualquer arquivo.
2. Substitua os arquivos do site pelos cinco arquivos listados acima.
3. No Firebase, abra o projeto `one-piece-rpg-8dbd2`.
4. Abra **Firestore Database**, selecione o banco **`oprpg`** e entre em **Regras**.
5. Apague o conteúdo antigo das regras, cole todo o conteúdo de `firestore.rules` e clique em **Publicar**.
6. Publique novamente o site na hospedagem que você já utiliza.
7. Abra a página publicada, saia da conta e entre novamente antes de testar.

As regras precisam ser publicadas no banco `oprpg`. Publicar somente no banco `(default)` não corrige o acesso deste sistema.

## O que foi corrigido

- O aplicativo e os serviços agora usam a mesma configuração do Firebase e o banco `oprpg`.
- A ficha ativa da campanha, o espelho usado pelo Mestre e a biblioteca do jogador são gravados em uma única operação; se uma gravação for recusada, nenhuma das cópias fica parcialmente atualizada.
- A edição de um campo não sobrescreve alterações recentes feitas pelo Mestre em outros campos, como PV e PD.
- Alterações feitas enquanto um salvamento está em andamento permanecem marcadas como pendentes.
- Ajustes simultâneos de PV e PD usam transações para não perder operações.
- Uma ficha antiga não substitui silenciosamente a nova ficha ativa após uma troca.
- Ao trocar ou arquivar a ficha ativa, os ajustes mais recentes do Mestre são preservados.
- Jogadores só podem gravar as próprias fichas; não podem assumir a ficha de outra pessoa alterando campos de proprietário.
- O Mestre pode ajustar a ficha ativa dos membros, mas não lê nem grava a biblioteca privada de fichas guardadas de cada jogador.
- A biblioteca privada continua acessível ao seu dono mesmo depois que ele deixa uma campanha.
- Entrar por convite, restaurar backups e carregar o navio e o mapa usam os mesmos caminhos e campos das regras.
- Os acompanhamentos em tempo real são encerrados ao sair ou trocar de campanha, evitando que dados da sessão anterior continuem chegando.
- Excluir uma ficha aguarda os salvamentos pendentes e impede que uma gravação antiga a recrie.
- Quando o Mestre remove uma ficha ativa, o salvamento automático do jogador não a publica novamente.
- Jogadores podem criar novas fichas e excluir somente as próprias; a exclusão de fichas de outras pessoas continua bloqueada.
- A exclusão confere o identificador da ficha para não apagar uma nova ficha ativada durante a operação.
- Salvar uma ficha sem alterações não cria uma nova revisão nem regrava cópias que já estão sincronizadas.
- O salvamento automático da ficha espera 4 segundos de pausa na digitação, em vez de gravar após menos de 1 segundo.
- Ajustes de PV e PD que não mudam nenhum valor não geram gravação.
- Entrar novamente em uma campanha da qual o jogador já participa não grava outra vez a lista de membros.
- O mapa espera uma pausa de 1,8 segundo durante os movimentos, grava ao terminar o arrasto e evita enviar estados sem alteração.
- Gravações atrasadas do mapa são canceladas ao trocar de campanha.
- O erro de cota do Firestore agora explica que as alterações ainda não foram salvas.

Estas melhorias reduzem o consumo, mas não removem o limite diário do plano gratuito do Firebase.

## Verificação recomendada no Firebase real

Use uma conta de Mestre e uma conta de jogador de teste, em navegadores diferentes:

1. Entre na mesma campanha com as duas contas.
2. Altere o nome e um atributo na ficha do jogador, salve e recarregue a página.
3. Com o Mestre, altere PV e PD; confirme que o jogador recebe os novos valores sem perder o nome e o atributo alterados.
4. Troque a ficha ativa do jogador, recarregue, saia e entre novamente; confirme que a ficha escolhida continua ativa.
5. Confirme que o Mestre vê somente a ficha ativa compartilhada e não as outras fichas da biblioteca privada.
6. Com o jogador, crie uma nova ficha, confirme que ela aparece no menu e recarregue a página.
7. Com o jogador, exclua uma ficha dele, recarregue e confirme que ela não reaparece. Tente excluir a ficha de outra pessoa somente se houver uma conta de teste para isso; o acesso deve ser recusado.
8. Com o Mestre, exclua a ficha ativa do jogador enquanto a conta dele estiver aberta. Ela não deve reaparecer; o jogador ainda deve conseguir criar ou ativar outra ficha.
9. Remova o jogador de teste da campanha; ele deve perder o acesso à ficha compartilhada da campanha, mas conservar as fichas da própria biblioteca.
10. Altere um campo da ficha, pare de digitar por 4 segundos e recarregue; a alteração deve continuar salva. Salve novamente sem mudar nada e confirme a mensagem de que nenhuma gravação foi necessária.
11. Arraste um token do mapa e solte; outro navegador deve mostrar a posição final. O sistema não precisa gravar cada pequeno movimento do arrasto.
12. Entre novamente com o código de uma campanha da qual o jogador já participa; o acesso deve continuar funcionando sem adicionar um membro duplicado.

A validação no Firebase real precisa ser feita depois da publicação das regras e com contas do proprietário. Os testes deste pacote usaram somente o emulador local.

## Testes incluídos

Foram aprovados 28 testes locais:

- 3 testes de comparação, mesclagem e preservação de alterações;
- 4 testes de economia de gravações e cancelamento de envios atrasados do mapa;
- 2 testes de entrada em campanha sem gravação repetida de quem já é membro;
- 19 testes no emulador do Firestore, cobrindo salvamento, concorrência, troca, criação e exclusão de ficha, convites, restauração, permissões e gravações sem alteração.

Para repeti-los em um computador com Node.js e Java instalados:

```bash
npm install
npm test
npm run test:firebase
```

Os arquivos `package.json`, `firebase.json` e a pasta `tests` são necessários apenas para repetir os testes; não precisam ser enviados para a página do site.

## Novidade da v4: mapas das ilhas do East Blue
Envie a pasta `mapas/` junto com o `index.html` (mesmo local no site). No painel do Mestre, em "Mapa Predefinido", escolha: Vila Foosha, Shells Town, Orange Town, Vila Syrup, Baratie, Arlong Park / Vila Cocoyashi ou Loguetown. Todos são vistos de cima, sem grade nem textos.

## Novidade da v5: bestiário ampliado
- 8 novas entradas do East Blue: Helmeppo, Pearl, Capitão Nezumi, Zeff, Kaya, Nojiko, Genzo e Gaimon.
- Nova categoria "East Blue — Aliados e NPCs" no filtro do bestiário.
