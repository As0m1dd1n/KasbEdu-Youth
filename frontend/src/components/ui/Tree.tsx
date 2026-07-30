import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'

export interface TreeNode {
  id: string | number
  label: ReactNode
  meta?: ReactNode
  dimmed?: boolean
  children?: TreeNode[]
}

interface TreeProps {
  nodes: TreeNode[]
  defaultExpanded?: boolean
}

export function Tree({ nodes, defaultExpanded = true }: TreeProps) {
  return (
    <ul className="flex flex-col gap-0.5">
      {nodes.map((node) => (
        <TreeItem key={node.id} node={node} depth={0} defaultExpanded={defaultExpanded} />
      ))}
    </ul>
  )
}

function TreeItem({ node, depth, defaultExpanded }: { node: TreeNode; depth: number; defaultExpanded: boolean }) {
  const [open, setOpen] = useState(defaultExpanded)
  const hasChildren = !!node.children?.length

  return (
    <li>
      <div
        className={`group flex items-center gap-1.5 rounded-lg py-1.5 pr-2 hover:bg-slate-50 ${node.dimmed ? 'opacity-50' : ''}`}
        style={{ paddingLeft: depth * 20 + 4 }}
      >
        {hasChildren ? (
          <button
            onClick={() => setOpen((o) => !o)}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
          >
            <ChevronRight className={`h-4 w-4 transition-transform ${open ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="w-5" />
        )}
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <span className="truncate text-sm text-slate-800">{node.label}</span>
          {node.meta && <span className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100">{node.meta}</span>}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {hasChildren && open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            {node.children!.map((child) => (
              <TreeItem key={child.id} node={child} depth={depth + 1} defaultExpanded={defaultExpanded} />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}
