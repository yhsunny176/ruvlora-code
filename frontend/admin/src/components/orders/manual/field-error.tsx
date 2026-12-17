export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-status-danger-ink text-xs">
      {message}
    </p>
  ) : null;
}
