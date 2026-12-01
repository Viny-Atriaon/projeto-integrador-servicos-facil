export function InstitucionalLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-gray-50 py-12">
      <div className="container max-w-3xl">
        <h1 className="text-3xl font-extrabold text-brand-500 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-base text-gray-600">{subtitle}</p>}

        <div className="prose prose-sm mt-8 max-w-none rounded-2xl bg-white p-8 shadow-sm sm:p-10 prose-headings:text-brand-500 prose-h2:mt-8 prose-h2:text-xl prose-h2:font-bold prose-h3:text-base prose-h3:font-bold prose-a:text-accent-500 prose-strong:text-gray-900">
          {children}
        </div>
      </div>
    </div>
  );
}
