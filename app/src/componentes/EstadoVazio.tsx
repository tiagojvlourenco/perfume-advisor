export function EstadoVazio({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <div className="mt-8 rounded-2xl border border-linha bg-superficie px-6 py-14 text-center">
      <p className="font-titulo text-2xl leading-snug">{titulo}</p>
      {texto && <p className="mx-auto mt-3 max-w-md text-[15px] text-texto-suave">{texto}</p>}
    </div>
  )
}
