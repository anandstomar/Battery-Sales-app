import { Component } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common'; // Important for standalone
import { FormsModule } from '@angular/forms';
import { GoogleSheetsService } from '../../services/google-sheets';

@Component({
  selector: 'app-new-bill',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe], // Standard pipes/directives/ngModel
  templateUrl: './new-bil.html'
})
export class NewBillComponent {
  
  // INITIALIZE WITH DEMO DATA FOR TESTING
  bill = {
    // Customer Details
    customer: 'Rakesh Sharma',
    contact: '9876543210',
    
    // New Battery Details (Real-world scenario)
    model: 'VoltMax Industrial X-200 (Tall Tubular 150Ah)', // Pre-match to a common model
    serialNo: 'VF-TBH-A10992', // Make up a standard-looking serial
    qty: 1,
    basePrice: 16500, // Approximate market price
    
    // Scrap Trade-in Details
    applyTradeIn: true, // Default to true for easy testing
    scrapModel: 'Luminous 135Ah (Dead)',
    scrapValuation: 2800 // Approximate trade-in value for lead-acid
  };

  isSaving = false;

  constructor(private sheetsService: GoogleSheetsService) {}

  // The dynamic math logic (Angular handles updates automatically)
  get taxableAmount() {
    return this.bill.basePrice - (this.bill.applyTradeIn ? this.bill.scrapValuation : 0);
  }

  // GST Breakdown (Standard 18% total = 9% + 9%)
  get cgst() { return this.taxableAmount * 0.09; }
  get sgst() { return this.taxableAmount * 0.09; }
  
  // The magic number! (Automatically updates live as you edit price/scrap)
  get grandTotal() { return this.taxableAmount + this.cgst + this.sgst; }

  // Function to save data to Google Sheets backend
  saveBill() {
    this.isSaving = true;
    
    // Flatten data for Google Sheets consumption
    const finalData = {
      customer: this.bill.customer,
      contact: this.bill.contact,
      model: this.bill.model,
      serialNo: this.bill.serialNo,
      qty: this.bill.qty,
      basePrice: this.bill.basePrice,
      applyTradeIn: this.bill.applyTradeIn ? 'Yes' : 'No',
      scrapModel: this.bill.applyTradeIn ? this.bill.scrapModel : 'N/A',
      scrapValuation: this.bill.applyTradeIn ? this.bill.scrapValuation : 0,
      grandTotal: this.grandTotal // Calculated Grand Total
    };

    // Call service to write to Sheets (via Apps Script POST request)
    this.sheetsService.saveBill(finalData).subscribe({
      next: (res: any) => {
        this.isSaving = false;
        alert(`🎉 Bill Saved Successfully! Grand Total: ₹${this.grandTotal.toLocaleString('en-IN')}`);
        // Optional: Reset form or navigate back to sales history
      },
      error: (err: any) => {
        console.error('Error saving bill:', err);
        alert('❌ Failed to save bill. Check Google Apps Script deployment or console logs.');
        this.isSaving = false;
      }
    });
  }
}