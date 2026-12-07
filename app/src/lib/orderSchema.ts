// Zod: library that describes what valid form data looks like and produces error messages
import { z } from 'zod'

// Rules for one order line
export const itemSchema = z.object({
  // Id text (can be blank for new lines)
  itemId: z.string(),
  // Required text
  productName: z.string().trim().min(1, 'Product name is required'),
  // Required stock code
  sku: z.string().trim().min(1, 'SKU is required'),
  // Whole number of at least 1
  orderedQuantity: z.number({ message: 'Enter a quantity' }).int('Quantity must be a whole number').positive('Quantity must be at least 1'),
  // Number, not negative
  unitPrice: z.number({ message: 'Enter a price' }).min(0, 'Price cannot be negative'),
})

// Rules for the whole order form
export const orderSchema = z.object({
  // A vendor must be selected
  vendorId: z.string().min(1, 'Select a vendor'),
  // A date must be entered
  expectedDeliveryDate: z.string().min(1, 'Expected delivery date is required'),
  // At least one item
  items: z.array(itemSchema).min(1, 'Add at least one item'),
})
// TypeScript type generated from the rules
export type OrderFormValues = z.infer<typeof orderSchema>

// Rules for the vendor form
export const vendorSchema = z.object({
  // At least 2 characters
  name: z.string().trim().min(2, 'Vendor name is required'),
  // Must look like an email address
  email: z.string().trim().email('Enter a valid email'),
  // At least 5 characters
  contact: z.string().trim().min(5, 'Contact number is required'),
})
// TypeScript type generated from the rules
export type VendorFormValues = z.infer<typeof vendorSchema>
