import { Module } from "@medusajs/framework/utils"
import GstInvoiceModuleService from "./service"

export const GST_INVOICE_MODULE = "gst_invoice"
export default Module(GST_INVOICE_MODULE, { service: GstInvoiceModuleService })
