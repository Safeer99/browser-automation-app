export default async function WorkflowPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  return (
    <main className="flex min-h-svh flex-col p-6">
      <h1 className="font-heading text-lg font-medium tracking-tight">
        Workflow {id}
      </h1>
    </main>
  )
}
