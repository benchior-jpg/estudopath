import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Termos de Uso · EstudoPath" };

export default function TermosPage() {
  return (
    <LegalPage title="Termos de Uso" updatedAt="1º de dezembro de 2026">
      <p>Ao usar o EstudoPath você concorda com estes termos. Se não concordar, não use o app.</p>

      <h2>1. O serviço</h2>
      <p>
        O EstudoPath gera trilhas de estudo gamificadas a partir de temas digitados ou PDFs enviados, com lições
        interativas e revisão espaçada. O uso é gratuito e não exige conta.
      </p>

      <h2>2. Conteúdo gerado por IA</h2>
      <ul>
        <li>As lições são criadas automaticamente por inteligência artificial e podem conter erros ou imprecisões.</li>
        <li>Confira informações importantes em fontes confiáveis. O app é uma ferramenta de apoio ao estudo e não substitui professores, livros ou orientação profissional.</li>
      </ul>

      <h2>3. Seus arquivos</h2>
      <ul>
        <li>Envie apenas PDFs que você tem o direito de usar.</li>
        <li>Não envie conteúdo ilegal, ofensivo ou que viole direitos de terceiros.</li>
        <li>Você continua dono do material enviado; o app só o processa para gerar a sua trilha.</li>
      </ul>

      <h2>4. Uso aceitável</h2>
      <p>
        Não tente sobrecarregar, burlar os limites de requisições, explorar falhas ou acessar dados de outras
        instalações. Podemos bloquear acessos abusivos.
      </p>

      <h2>5. Disponibilidade</h2>
      <p>
        A geração depende de serviços de IA de terceiros, que podem ficar indisponíveis ou sobrecarregados. Nesses casos o
        app avisa e oferece a Trilha Demo. O serviço é oferecido &quot;no estado em que se encontra&quot;, sem garantia de
        funcionamento ininterrupto.
      </p>

      <h2>6. Privacidade</h2>
      <p>
        O tratamento de dados está descrito na <a href="/privacidade" className="font-bold text-info underline">Política de Privacidade</a>.
      </p>

      <h2>7. Alterações</h2>
      <p>Estes termos podem ser atualizados; a versão em vigor é sempre a publicada nesta página.</p>
    </LegalPage>
  );
}
