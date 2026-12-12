import { db, type Aid, type Expense, type WorkPay } from '../db'

export const addExpense = (e: Omit<Expense, 'id'>) => db.expenses.add(e)
export const deleteExpense = (id: number) => db.expenses.delete(id)
/** Atura una despesa recurrent a partir d'avui (les ocurrències passades es queden). */
export const stopExpense = (id: number, until: string) => db.expenses.update(id, { until })

export const addAid = (a: Omit<Aid, 'id'>) => db.aids.add(a)
export const updateAid = (id: number, patch: Partial<Aid>) => db.aids.update(id, patch)
export const deleteAid = (id: number) => db.aids.delete(id)

export const saveWorkPay = (p: Omit<WorkPay, 'id'>) => db.workPay.put({ ...p, id: 'me' })
