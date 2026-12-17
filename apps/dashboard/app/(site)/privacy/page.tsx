export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-[900px] px-5 py-12 sm:px-8 lg:py-16">
      <h1 className="font-display text-[40px] leading-[1.03] sm:text-[56px]">Privacy</h1>
      <p className="mt-4 max-w-[54ch] text-[18px] text-muted-foreground">OneClick RAG is self-hosted. Whoever runs a dashboard controls its data; these notes describe what the software itself stores and sends.</p>
      <div className="prose-doc mt-8">
        <h2>What the dashboard stores</h2>
        <ul>
          <li>Accounts: name, email and a bcrypt hash of the password.</li>
          <li>Knowledge: the files, pages and records you connect, the text extracted from them, and their search index.</li>
          <li>Conversations: visitors&apos; questions and the answers, with the website they came from, ratings and any metadata your site sends.</li>
          <li>Settings, including API keys for AI models and database connection strings, which never leave the server and are masked in the dashboard.</li>
        </ul>
        <p>All of it lives in the dashboard&apos;s own database, by default a folder named data next to the app.</p>
        <h2>What the chat widget stores in a visitor&apos;s browser</h2>
        <p>Two random identifiers in local storage: one for the visitor and one for their current conversation, so the conversation survives a page reload. No cookies, no tracking, no third-party scripts.</p>
        <h2>What is sent to an AI provider</h2>
        <p>When a model is connected, each question is sent to that provider along with the passages found for it, and the provider&apos;s own privacy terms apply. With Ollama the model runs on your machine and nothing leaves it. With no model, nothing is sent anywhere.</p>
        <h2>Deleting data</h2>
        <p>Remove a source and everything indexed from it is deleted. Conversations can be deleted one by one, and deleting a project removes all of its knowledge, conversations and keys.</p>
      </div>
    </div>
  );
}
