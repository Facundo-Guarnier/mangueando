import * as React from 'react'
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import { Check, ChevronRight, Circle } from 'lucide-react'

import { cn } from '@/lib/utils'

/**
 * Menú desplegable Material 3 sobre Radix: contenedor `surface-container`, `rounded-xs`,
 * `shadow-m3-2` e ítems de 48 px con resaltado de `on-surface` al 8 %. Un ítem destructivo se
 * pinta con `className="text-error"`. Los ítems con enlace usan `asChild`
 * (`<DropdownMenuItem asChild><a href="…">…</a></DropdownMenuItem>`).
 *
 * Un ícono va suelto adelante del texto: el ítem lo separa 12 px y lo dibuja de 20. Sin `mr-*` en el
 * ícono, que se sumaría. El tamaño es solo el default: el `:where()` le saca peso, así que le gana
 * cualquier clase, en el ícono (`size-4`) o en el ítem (`[&_svg]:size-4`).
 *
 * Teclado (patrón `menu` de ARIA): las flechas dan la vuelta y Tab cierra el menú, también desde un
 * submenú, con el foco de vuelta en el disparador. Radix, de fábrica, no hace ninguna de las dos.
 * `loop={false}` saca la vuelta, y un `onKeyDown` que cancele el Tab evita que cierre.
 */
const ITEM_BASE =
  'relative flex min-h-12 cursor-default select-none items-center gap-3 rounded-xs text-m3-label-lg outline-hidden transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-(--md-disabled-content) data-[highlighted]:bg-on-surface/[0.08] [:where(&)_svg]:size-5 [:where(&)_svg]:shrink-0'

const SUPERFICIE =
  'z-50 min-w-32 overflow-hidden rounded-xs bg-surface-container p-1 text-on-surface shadow-m3-2 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2'

/** Cierra el menú desde el contenido: Radix no expone cómo hacerlo. */
const CerrarMenuContext = React.createContext<() => void>(() => undefined)

/** El `onKeyDown` del contenido: primero el de la app; si no cancela el Tab, cierra todo el menú. */
function useTabCierra(onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>) {
  const cerrar = React.useContext(CerrarMenuContext)
  return (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    if (event.key === 'Tab' && !event.defaultPrevented) cerrar()
  }
}

function DropdownMenu({
  open,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  const [propio, setPropio] = React.useState(defaultOpen)
  const cambiar = (abierto: boolean) => {
    setPropio(abierto)
    onOpenChange?.(abierto)
  }
  return (
    <CerrarMenuContext.Provider value={() => cambiar(false)}>
      <DropdownMenuPrimitive.Root
        data-slot="dropdown-menu"
        open={open ?? propio}
        onOpenChange={cambiar}
        {...props}
      />
    </CerrarMenuContext.Provider>
  )
}

function DropdownMenuTrigger(props: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return <DropdownMenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />
}

function DropdownMenuGroup(props: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />
}

function DropdownMenuPortal(props: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return <DropdownMenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />
}

function DropdownMenuSub(props: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  return <DropdownMenuPrimitive.Sub data-slot="dropdown-menu-sub" {...props} />
}

function DropdownMenuRadioGroup(
  props: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>
) {
  return <DropdownMenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        ITEM_BASE,
        'px-3 py-1.5 data-[state=open]:bg-on-surface/[0.08]',
        inset && 'pl-8',
        className
      )}
      {...props}
    >
      {children}
      <ChevronRight aria-hidden="true" className="ml-auto size-4" />
    </DropdownMenuPrimitive.SubTrigger>
  )
}

function DropdownMenuSubContent({
  className,
  loop = true,
  onKeyDown,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  const alPresionar = useTabCierra(onKeyDown)
  return (
    <DropdownMenuPrimitive.SubContent
      data-slot="dropdown-menu-sub-content"
      loop={loop}
      onKeyDown={alPresionar}
      className={cn(SUPERFICIE, className)}
      {...props}
    />
  )
}

function DropdownMenuContent({
  className,
  sideOffset = 4,
  loop = true,
  onKeyDown,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  const alPresionar = useTabCierra(onKeyDown)
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        loop={loop}
        onKeyDown={alPresionar}
        className={cn(SUPERFICIE, className)}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  )
}

function DropdownMenuItem({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(ITEM_BASE, 'px-3 py-1.5', inset && 'pl-8', className)}
      {...props}
    />
  )
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(ITEM_BASE, 'py-1.5 pr-3 pl-9', className)}
      checked={checked}
      {...props}
    >
      <span className="absolute left-3 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Check aria-hidden="true" className="size-4" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  )
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(ITEM_BASE, 'py-1.5 pr-3 pl-9', className)}
      {...props}
    >
      <span className="absolute left-3 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Circle aria-hidden="true" className="size-2 fill-current" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  )
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & { inset?: boolean }) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      className={cn(
        'px-3 py-1.5 text-m3-label-md text-on-surface-variant',
        inset && 'pl-8',
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn('-mx-1 my-1 h-px bg-outline-variant', className)}
      {...props}
    />
  )
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn('ml-auto text-m3-label-md tracking-widest text-on-surface-variant', className)}
      {...props}
    />
  )
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
}
