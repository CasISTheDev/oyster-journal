import * as React from "react";

export function PageContainer({
  children,
  className,
  ...props
}: React.ComponentProps<"main">) {
  return (
    <main className="min-h-screen bg-background" {...props}>
      <div className="main-content-gradient min-h-screen w-full">
        <div className="max-w-7xl mx-auto w-full px-6 py-8 space-y-8 lg:px-8">
          {children}
        </div>
      </div>
    </main>
  );
}
