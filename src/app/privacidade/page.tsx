import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Política de Privacidade · EstudoPath" };

export default function PrivacidadePage() {
  return (
    <LegalPage title="Política de Privacidade" updatedAt="1º de dezembro de 2026">
      <p>
        O EstudoPath transforma temas e arquivos PDF em trilhas de estudo. Esta política explica quais dados usamos,
        por quê e como você mantém o controle sobre eles.
      </p>

      <h2>1. Sem conta e sem cadastro</h2>
      <p>
        O app não pede login, nome, e-mail nem dados de pagamento. Não existe feed social nem ranking público: seu
        progresso não é exibido para outras pessoas.
      </p>

      <h2>2. Upload de PDF</h2>
      <ul>
        <li>O PDF enviado é processado no servidor apenas para extrair o texto das páginas que você escolher.</li>
        <li>O arquivo em si não é guardado. Guardamos só o texto extraído, identificado pelo hash SHA-256 do arquivo, para que um reenvio do mesmo PDF seja instantâneo.</li>
        <li>Limite de 10 MB por arquivo. PDFs protegidos por senha não são lidos.</li>
      </ul>

      <h2>3. Processamento por IA</h2>
      <ul>
        <li>Para gerar a trilha, o tema digitado ou o texto do PDF é enviado ao Google Gemini (Google AI Studio ou Vertex AI), conforme a chave configurada.</li>
        <li>PDFs escaneados (quase sem texto selecionável) são enviados inteiros ao Gemini para leitura visual.</li>
        <li>O tratamento desses dados pelo Google segue os termos e a política de privacidade do serviço Gemini usado.</li>
        <li>Não envie documentos com dados pessoais sensíveis ou confidenciais.</li>
      </ul>

      <h2>4. Progresso de estudo</h2>
      <p>
        Trilhas, respostas, XP, ofensiva, missões diárias, agenda de revisão espaçada e preferências (tema, cor, fonte,
        sons) ficam no banco de dados do servidor que hospeda o app. Esses dados servem apenas para o funcionamento do
        estudo, não são vendidos e não são usados para publicidade.
      </p>

      <h2>5. Armazenamento no aparelho</h2>
      <p>
        O navegador guarda somente a escolha de tema claro/escuro. Não usamos cookies de rastreamento nem ferramentas de
        análise de terceiros.
      </p>

      <h2>6. Seus controles</h2>
      <ul>
        <li>Excluir uma trilha apaga também suas unidades, lições, questões e revisões.</li>
        <li>Exportar uma trilha gera um arquivo .json ou .md que fica só com você.</li>
        <li>Para pedir a remoção de todos os dados de uma instalação, fale com quem administra o servidor do app.</li>
      </ul>

      <h2>7. Segurança</h2>
      <p>
        Uploads são validados (tamanho e assinatura de PDF), as rotas têm limite de requisições por IP e as respostas de
        erro não expõem detalhes internos do servidor.
      </p>

      <h2>8. Alterações</h2>
      <p>Mudanças relevantes nesta política serão publicadas nesta página com a nova data de atualização.</p>
    </LegalPage>
  );
}
