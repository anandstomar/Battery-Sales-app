import { Component, OnInit, HostListener, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GoogleSheetsService } from '../../services/google-sheets';


@Component({
  selector: 'app-sales-history',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sales-history.html'
})
export class SalesHistoryComponent implements OnInit {
  sales: any[] = [];
  filteredSales: any[] = [];
  searchTerm = '';
  isLoading = false;
  editingSale: any = null;
  serialSearchTerm = '';
  startDate = '';
  endDate = '';
  currentPage: number = 1;
  itemsPerPage: number = 10;
  isAuthenticated = false;
  enteredPin = '';
  readonly SECRET_PIN = '2026';

  @ViewChild('invoiceModal') invoiceModal!: ElementRef<HTMLDialogElement>;
  @ViewChild('editModal') editModal!: ElementRef<HTMLDialogElement>;

  openMenuIndex: number | null = null;

  // --- NEW INVOICE MODAL STATE ---
  // isGenerating = false;
  newBill = {
    customer: '',
    contact: '',
    model: '',
    serialNo: '',
    basePrice: null as number | null,
    applyTradeIn: false,
    scrapValuation: null as number | null,
    isInterState: false,
    amountPaid: null as number | null
  };

  constructor(private sheetsService: GoogleSheetsService) { }

  ngOnInit() {
    // 1. Instantly load whatever is currently in memory (0 seconds!)
    this.sheetsService.sales$.subscribe((data) => {
      this.sales = data;
      this.filterData();
    });

    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (sessionStorage.getItem('isUnlocked') === 'true') {
        this.isAuthenticated = true;
        this.loadInitialData(); // Only load data if unlocked
      }
    }
    // 2. If memory is totally empty (first time opening the app), do a background fetch
    if (this.sales.length === 0) {
      this.refreshData();
    }
  }

  loadInitialData() {
    // 1. Instantly load whatever is currently in memory
    this.sheetsService.sales$.subscribe((data) => {
      this.sales = data;
      this.filterData();
    });

    // 2. If memory is totally empty (first time opening), do a background fetch
    if (this.sales.length === 0) {
      this.refreshData();
    }
  }

  verifyPin() {
    if (this.enteredPin === this.SECRET_PIN) {
      this.isAuthenticated = true;
      
      // Safely set sessionStorage
      if (typeof window !== 'undefined' && window.sessionStorage) {
        sessionStorage.setItem('isUnlocked', 'true');
      }
      
      this.loadInitialData(); // Fetch data upon successful login
    } else {
      alert('Incorrect PIN. Access Denied.');
      this.enteredPin = ''; // Clear the input
    }
  }

  

  logout() {
    this.isAuthenticated = false;
    
    // Safely clear sessionStorage
    if (typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.removeItem('isUnlocked');
    }
    
    this.enteredPin = '';
    
    // Clear the sensitive data from memory
    this.sales = [];
    this.filteredSales = [];
  }
  

  toggleMenu(index: number, event: Event) {
    event.stopPropagation(); // Prevents the click from instantly closing the menu again
    this.openMenuIndex = this.openMenuIndex === index ? null : index;
  }

  @HostListener('document:click')
  closeMenu() {
    this.openMenuIndex = null; // Closes menu if user clicks anywhere else on the page
  }

  // 3. This only runs when you manually click the Refresh button
  refreshData() {
    this.isLoading = true;
    this.sheetsService.fetchSalesHistory().subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching data:', err);
        this.isLoading = false;
      }
    });
  }

  filterData() {
    this.currentPage = 1;
    this.filteredSales = this.sales.filter(sale => {

      // 1. Check Customer Name
      const custName = sale.Customer ? sale.Customer.toLowerCase() : '';
      const matchesCustomer = custName.includes(this.searchTerm.toLowerCase());

      // 2. Check Serial Number
      const serialNum = sale.SerialNo ? String(sale.SerialNo).toLowerCase() : '';
      const matchesSerial = serialNum.includes(this.serialSearchTerm.toLowerCase());

      // 3. Check Date Range (The New Logic!)
      let matchesDate = true;

      // Only run date math if the user actually picked a date
      if (this.startDate || this.endDate) {
        // Convert the Google Sheet timestamp into a pure JavaScript time number
        const saleTime = new Date(sale.Date).getTime();

        if (this.startDate) {
          // Force the start time to 00:00:00 (Midnight at the start of the day)
          const start = new Date(this.startDate).setHours(0, 0, 0, 0);
          if (saleTime < start) matchesDate = false;
        }

        if (this.endDate) {
          // Force the end time to 23:59:59 (One second before midnight ends the day)
          const end = new Date(this.endDate).setHours(23, 59, 59, 999);
          if (saleTime > end) matchesDate = false;
        }
      }

      // 4. A row must pass ALL active filters to be shown!
      return matchesCustomer && matchesSerial && matchesDate;
    });
  }

  get totalPages(): number {
    return Math.ceil(this.filteredSales.length / this.itemsPerPage);
  }

  // This cuts out exactly the 10 records needed for the current page
  get paginatedSales(): any[] {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    return this.filteredSales.slice(startIndex, endIndex);
  }

  // Creates an array of page numbers [1, 2, 3...] for the HTML to loop over
  get pagesArray(): number[] {
    return Array(this.totalPages).fill(0).map((x, i) => i + 1);
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  getTotalRevenue(): number {
    return this.filteredSales.reduce((sum, sale) => sum + (Number(sale.GrandTotal) || 0), 0);
  }

  sendWhatsAppReceipt(sale: any) {
    // 1. Clean the phone number (remove spaces, dashes, or brackets)
    // If they didn't include +91, we assume Indian number and prepend 91.
    let phone = sale.Contact ? String(sale.Contact).replace(/\D/g, '') : '';
    if (phone.length === 10) {
      phone = '91' + phone;
    }

    if (!phone) {
      alert('No valid contact number found for this customer.');
      return;
    }

    // 2. Format the Date safely
    const saleDate = new Date(sale.Date).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric'
    });

    // 3. Draft the WhatsApp Message (* text * makes it bold in WhatsApp)
   // 3. Draft the WhatsApp Message (* text * makes it bold in WhatsApp)
    const message = `
⚡ *Raju Battery - Digital Receipt* ⚡
-----------------------------------
*Date:* ${saleDate}
*Customer:* ${sale.Customer}
*Model:* ${sale.Model}
*Serial No:* ${sale.SerialNo || 'N/A'}
-----------------------------------
*Base Price:* ₹${Number(sale.BasePrice || 0).toLocaleString('en-IN')}
*Scrap Discount:* -₹${Number(sale.ScrapValuation || 0).toLocaleString('en-IN')}
*GST (18%):* ₹${Number(sale.TotalTax || 0).toLocaleString('en-IN')}
*Grand Total:* ₹${Number(sale.GrandTotal || 0).toLocaleString('en-IN')}
-----------------------------------
Thank you for choosing Raju Battery Hub! 
Your warranty is valid from today's date. Keep this digital receipt safe.`;

    // 4. Encode the message so it works in a URL
    const encodedMessage = encodeURIComponent(message);

    // 5. Open the WhatsApp API in a new tab
    // This will open the WhatsApp Desktop App (if installed) or WhatsApp Web
    window.open(`https://wa.me/${phone}?text=${encodedMessage}`, '_blank');
  }


// saveEdit() {
//     // 1. Calculate taxes for the edited item
//     const base = Number(this.editingSale['Base Price'] || this.editingSale.BasePrice || 0);
//     const scrap = Number(this.editingSale.ScrapValuation || this.editingSale.scrapValuation || 0);
//     const taxableValue = base - scrap;
//     const totalTaxAmount = taxableValue * 0.18;

//     // 2. Check if the existing record was Inter-state (Defaults to 'No' if undefined)
//     const isInter = this.editingSale.IsInterState === 'Yes';

//     let cgstVal = 0;
//     let sgstVal = 0;
//     let igstVal = 0;

//     if (isInter) {
//       igstVal = totalTaxAmount;
//     } else {
//       cgstVal = totalTaxAmount / 2;
//       sgstVal = totalTaxAmount / 2;
//     }

//     // 3. Package the data FIRST (matching the 12 columns Apps Script expects)
//     const updatedData = {
//       Date: this.editingSale.Date,
//       customer: this.editingSale.Customer,
//       contact: this.editingSale.Contact,
//       model: this.editingSale.Model,
//       serialNo: this.editingSale.SerialNo,
//       basePrice: base,
//       scrapValuation: scrap,
//       IsInterState: isInter ? 'Yes' : 'No',
//       CGST: cgstVal,
//       SGST: sgstVal,
//       IGST: igstVal,
//       TotalTax: totalTaxAmount,
//       grandTotal: this.editGrandTotal,
//       AmountPaid: Number(this.editingSale.AmountPaid || 0), 
//       BalanceDue: this.editGrandTotal - Number(this.editingSale.AmountPaid || 0)
//     };

//     this.editingSale = null; // Close the modal instantly

//     // 4. Send it to Google in the background without making the user wait
//     this.sheetsService.updateBill(updatedData).subscribe({
//       next: () => {
//         this.sheetsService.fetchSalesHistory().subscribe();
//       },
//       error: (err) => {
//         console.warn('Background sync note (safe to ignore if data saved):', err);
//       }
//     });
//   }

  // --- EDIT MODAL CALCULATIONS ---

getEditTaxableValue(): number {
  if (!this.editingSale) return 0;
  // Safely handle spacing quirks in Google Sheets headers
  const base = Number(this.editingSale['Base Price'] || this.editingSale.BasePrice || 0);
  const scrap = Number(this.editingSale.ScrapValuation || this.editingSale.scrapValuation || 0);
  return base - scrap;
}

getEditTaxAmount(): number {
  return this.getEditTaxableValue() * 0.18;
}

get editGrandTotal(): number {
  return this.getEditTaxableValue() + this.getEditTaxAmount();
}

  // --- GENERATE INVOICE MODAL FUNCTIONS ---

  openGenerateInvoice() {
    // This native command forces the modal into the browser's "Top Layer"
    this.invoiceModal.nativeElement.showModal();
  }

  closeGenerateInvoice() {
    this.invoiceModal.nativeElement.close();
  }

  getScrapCount(): number {
    return this.filteredSales.filter(sale =>
      (sale.ScrapValuation > 0 || sale.scrapValuation > 0)
    ).length;
  }

  // Helper to calculate taxable value after scrap discount
  getTaxableValue(): number {
    const base = this.newBill.basePrice || 0;
    const scrap = this.newBill.applyTradeIn ? (this.newBill.scrapValuation || 0) : 0;
    return base - scrap;
  }

  // Helper to calculate total tax (18%)
  getTaxAmount(): number {
    return this.getTaxableValue() * 0.18;
  }

  // The Final Grand Total
  get newGrandTotal(): number {
    return this.getTaxableValue() + this.getTaxAmount();
  }

  // saveNewInvoice() {
  //   this.isLoading = true;

  //   const base = this.newBill.basePrice || 0;
  //   const scrap = this.newBill.applyTradeIn ? (this.newBill.scrapValuation || 0) : 0;
  //   const taxableValue = base - scrap;

  //   // 2. Calculate the Total Tax (18%)
  //   const totalTaxAmount = taxableValue * 0.18;

  //   // 3. Separate into CGST/SGST or IGST based on the toggle
  //   let cgstVal = 0;
  //   let sgstVal = 0;
  //   let igstVal = 0;

  //   if (this.newBill.isInterState) {
  //     igstVal = totalTaxAmount;         // 18% IGST
  //   } else {
  //     cgstVal = totalTaxAmount / 2;     // 9% CGST
  //     sgstVal = totalTaxAmount / 2;     // 9% SGST
  //   }

  //   const billData = {
  //     customer: this.newBill.customer,
  //     contact: this.newBill.contact,
  //     model: this.newBill.model,
  //     serialNo: this.newBill.serialNo,
  //     basePrice: Number(this.newBill.basePrice || 0),
  //     applyTradeIn: this.newBill.applyTradeIn ? 'Yes' : 'No',
  //     scrapModel: 'N/A', // Auto-filled for quick POS
  //     scrapValuation: Number(this.newBill.applyTradeIn ? (this.newBill.scrapValuation || 0) : 0),
  //     IsInterState: this.newBill.isInterState ? 'Yes' : 'No',
  //     CGST: cgstVal,
  //     SGST: sgstVal,
  //     IGST: igstVal,
  //     TotalTax: totalTaxAmount,
  //     grandTotal: this.newGrandTotal,
  //     AmountPaid: Number(this.newBill.amountPaid || 0),
  //     BalanceDue: this.newGrandTotal - Number(this.newBill.amountPaid || 0)
  //   };

  //   this.sheetsService.saveBill(billData).subscribe({
  //     next: () => {
  //       this.isLoading = false;
  //       this.closeGenerateInvoice();

  //       // Refresh table in background to grab the new row we just created
  //       this.sheetsService.fetchSalesHistory().subscribe();
  //     },
  //     error: (err) => {
  //       console.error(err);
  //       alert('Failed to save invoice.');
  //       this.isLoading = false;
  //     }
  //   });
  // }

  // --- PDF GENERATOR ---
  generatePDF(sale: any) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow pop-ups to generate PDFs.');
      return;
    }

    const dateStr = new Date(sale.Date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    const balance = Number(sale.BalanceDue || 0);
    const statusBadge = balance <= 0 
      ? '<span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:4px; font-weight:bold;">PAID IN FULL</span>'
      : `<span style="background:#fee2e2; color:#991b1b; padding:4px 8px; border-radius:4px; font-weight:bold;">DUE: ₹${balance.toFixed(2)}</span>`;

    const htmlContent = `
      <html>
        <head>
          <title>Invoice - ${sale.Customer}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; margin: 0; padding: 40px; }
            .invoice-box { max-width: 800px; margin: auto; border: 1px solid #eee; padding: 30px; border-radius: 8px; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 20px; margin-bottom: 20px; }
            .header h1 { margin: 0; color: #2563eb; }
            .details { display: flex; justify-content: space-between; margin-bottom: 30px; line-height: 1.6; }
            table { w-full; width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th, td { text-align: left; padding: 12px; border-bottom: 1px solid #ddd; }
            th { background-color: #f8fafc; }
            .totals { width: 50%; float: right; }
            .totals-row { display: flex; justify-content: space-between; padding: 8px 0; }
            .totals-row.bold { font-weight: bold; font-size: 1.2em; border-top: 2px solid #333; padding-top: 12px; }
            .footer { clear: both; margin-top: 50px; text-align: center; color: #777; font-size: 0.9em; border-top: 1px solid #eee; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="invoice-box">
            <div class="header">
              <div>
                <h1>TAX INVOICE</h1>
                <p><strong>Raju Battery Hub</strong><br>123 Power Street, Sector 4<br>GSTIN: 22AAAAA0000A1Z5</p>
              </div>
              <div style="text-align: right;">
                <p><strong>Invoice Date:</strong> ${dateStr}</p>
                <p><strong>Serial No:</strong> ${sale.SerialNo || 'N/A'}</p>
                <div style="margin-top:10px;">${statusBadge}</div>
              </div>
            </div>
            
            <div class="details">
              <div>
                <strong>Billed To:</strong><br>
                ${sale.Customer}<br>
                Phone: ${sale.Contact || 'N/A'}
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Item Description</th>
                  <th>Quantity</th>
                  <th style="text-align:right;">Base Price</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>${sale.Model}</td>
                  <td>1</td>
                  <td style="text-align:right;">₹${Number(sale.BasePrice || 0).toFixed(2)}</td>
                </tr>
              </tbody>
            </table>

            <div class="totals">
              <div class="totals-row"><span>Subtotal:</span> <span>₹${Number(sale.BasePrice || 0).toFixed(2)}</span></div>
              <div class="totals-row" style="color:#166534;"><span>Scrap Discount:</span> <span>- ₹${Number(sale.ScrapValuation || 0).toFixed(2)}</span></div>
              <div class="totals-row"><span>Taxes (GST 18%):</span> <span>₹${Number(sale.TotalTax || 0).toFixed(2)}</span></div>
              <div class="totals-row bold"><span>Grand Total:</span> <span>₹${Number(sale.GrandTotal || 0).toFixed(2)}</span></div>
              <div class="totals-row"><span>Amount Paid:</span> <span>₹${Number(sale.AmountPaid || 0).toFixed(2)}</span></div>
              <div class="totals-row" style="color:#b91c1c; font-weight:bold;"><span>Balance Due:</span> <span>₹${balance.toFixed(2)}</span></div>
            </div>

            <div class="footer">
              Thank you for your business!<br>
              Warranty valid from the date of purchase.
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  }

  editTransaction(sale: any) {
    // 1. Set the data (this triggers the *ngIf to render the dialog)
    this.editingSale = { ...sale };
    
    // 2. Wait for Angular to render the dialog, then open it natively
    setTimeout(() => {
      if (this.editModal) {
        this.editModal.nativeElement.showModal();
      }
    }, 0);
  }

  // // --- QUICK SETTLE BALANCE ---
  // markAsPaid(sale: any) {
  //   // 1. Show the loading spinner so the user knows it's working
  //   this.isLoading = true;
    
  //   // 2. Package the exact format your Google Script expects for an update
  //   const updatedData = {
  //     Date: sale.Date,
  //     customer: sale.Customer,
  //     contact: sale.Contact,
  //     model: sale.Model,
  //     serialNo: sale.SerialNo,
  //     basePrice: sale.BasePrice,
  //     scrapValuation: sale.ScrapValuation,
  //     IsInterState: sale.IsInterState,
  //     CGST: sale.CGST,
  //     SGST: sale.SGST,
  //     IGST: sale.IGST,
  //     TotalTax: sale.TotalTax,
  //     grandTotal: sale.GrandTotal,
      
  //     // --> The Magic Part: Set Paid to Total, and Due to 0
  //     AmountPaid: sale.GrandTotal, 
  //     BalanceDue: 0                
  //   };

  //   // 3. Send to Google Sheets and refresh the table
  //   this.sheetsService.updateBill(updatedData).subscribe({
  //     next: () => {
  //       this.sheetsService.fetchSalesHistory().subscribe(() => {
  //         this.isLoading = false; // Turn off spinner when done
  //       });
  //     },
  //     error: (err) => {
  //       console.error(err);
  //       this.isLoading = false;
  //       alert('Failed to update payment status.');
  //     }
  //   });
  // }

  cancelEdit() {
    // 1. Close the native dialog
    if (this.editModal) {
      this.editModal.nativeElement.close();
    }
    
    // 2. Clear the data after the closing animation finishes (optional, but clean)
    setTimeout(() => {
      this.editingSale = null;
    }, 150); 
  }

 saveNewInvoice() {
    // We don't need this.isLoading = true anymore because it happens instantly!

    const base = this.newBill.basePrice || 0;
    const scrap = this.newBill.applyTradeIn ? (this.newBill.scrapValuation || 0) : 0;
    const taxableValue = base - scrap;
    const totalTaxAmount = taxableValue * 0.18;

    let cgstVal = 0; let sgstVal = 0; let igstVal = 0;
    if (this.newBill.isInterState) {
      igstVal = totalTaxAmount;
    } else {
      cgstVal = totalTaxAmount / 2;
      sgstVal = totalTaxAmount / 2;
    }

    const billData = {
      Date: new Date().toISOString(), // Add Date so it has a unique ID locally
      customer: this.newBill.customer,
      contact: this.newBill.contact,
      model: this.newBill.model,
      serialNo: this.newBill.serialNo,
      basePrice: base,
      scrapValuation: scrap,
      grandTotal: this.newGrandTotal,

      // 2. Uppercase keys (For your local HTML table to display instantly)
      Customer: this.newBill.customer,
      Contact: this.newBill.contact,
      Model: this.newBill.model,
      SerialNo: this.newBill.serialNo,
      BasePrice: base,
      ScrapValuation: scrap,
      GrandTotal: this.newGrandTotal,

      // 3. Tax and Payment fields
      IsInterState: this.newBill.isInterState ? 'Yes' : 'No',
      CGST: cgstVal,
      SGST: sgstVal,
      IGST: igstVal,
      TotalTax: totalTaxAmount,
      AmountPaid: Number(this.newBill.amountPaid || 0),
      BalanceDue: this.newGrandTotal - Number(this.newBill.amountPaid || 0)
    };

    // --- OPTIMISTIC UPDATE: DO THIS FIRST ---
    // 1. Add the new bill to the very top of our local table instantly
    this.sales = [billData, ...this.sales]; 
    this.filterData(); // Refresh the visible table
    
    // 2. Close the modal instantly
    this.closeGenerateInvoice();

    // --- BACKGROUND SYNC: DO THIS SECOND ---
    // 3. Send to Google Sheets silently in the background
    this.sheetsService.saveBill(billData).subscribe({
      next: () => {
        console.log('Successfully synced new invoice to Google Sheets.');
      },
      error: (err) => {
        console.error('Background Sync Error:', err);
        alert('Warning: Invoice created locally but failed to sync to Google Sheets. Check your internet connection.');
      }
    });
 }


  saveEdit() {
    const base = Number(this.editingSale['Base Price'] || this.editingSale.BasePrice || 0);
    const scrap = Number(this.editingSale.ScrapValuation || this.editingSale.scrapValuation || 0);
    const taxableValue = base - scrap;
    const totalTaxAmount = taxableValue * 0.18;
    const isInter = this.editingSale.IsInterState === 'Yes';

    let cgstVal = 0; let sgstVal = 0; let igstVal = 0;
    if (isInter) { igstVal = totalTaxAmount; } 
    else { cgstVal = totalTaxAmount / 2; sgstVal = totalTaxAmount / 2; }

    const updatedData = {
      Date: this.editingSale.Date,
      Customer: this.editingSale.Customer,
      Contact: this.editingSale.Contact,
      Model: this.editingSale.Model,
      SerialNo: this.editingSale.SerialNo,
      BasePrice: base,
      ScrapValuation: scrap,
      IsInterState: isInter ? 'Yes' : 'No',
      CGST: cgstVal, SGST: sgstVal, IGST: igstVal,
      TotalTax: totalTaxAmount,
      GrandTotal: this.editGrandTotal,
      AmountPaid: Number(this.editingSale.AmountPaid || 0),
      BalanceDue: this.editGrandTotal - Number(this.editingSale.AmountPaid || 0)
    };

    // --- OPTIMISTIC UPDATE ---
    // 1. Find the exact row in our local data and update it instantly
    const index = this.sales.findIndex(s => s.Date === updatedData.Date);
    if (index !== -1) {
      this.sales[index] = updatedData;
      this.filterData(); // Refresh visible table
    }

    // 2. Close modal instantly
    if (this.editModal) { this.editModal.nativeElement.close(); }
    setTimeout(() => { this.editingSale = null; }, 150);

    // --- BACKGROUND SYNC ---
    // 3. Send update to Google Sheets silently
    this.sheetsService.updateBill(updatedData).subscribe({
      next: () => console.log('Edit synced to Google Sheets.'),
      error: (err) => console.error('Sync error:', err)
    });
  }


  markAsPaid(sale: any) {
    // --- OPTIMISTIC UPDATE ---
    // 1. Find the local record and update the math instantly
    const index = this.sales.findIndex(s => s.Date === sale.Date);
    if (index !== -1) {
      this.sales[index].AmountPaid = this.sales[index].GrandTotal;
      this.sales[index].BalanceDue = 0;
      this.filterData(); // The red "Due" badge will instantly turn green!
    }

    // --- BACKGROUND SYNC ---
    // 2. Package the updated row and send it silently
    const updatedData = { ...this.sales[index] }; 
    
    this.sheetsService.updateBill(updatedData).subscribe({
      next: () => console.log('Payment status synced to Google Sheets.'),
      error: (err) => console.error('Sync error:', err)
    });
  }
}



