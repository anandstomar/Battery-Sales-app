// import { Injectable } from '@angular/core';
// import { HttpClient, HttpHeaders } from '@angular/common/http';
// import { Observable } from 'rxjs';

// @Injectable({
//   providedIn: 'root'
// })
// export class GoogleSheetsService {
//   // PASTE YOUR GOOGLE APPS SCRIPT WEB APP URL HERE
//   private scriptUrl = '';

//   constructor(private http: HttpClient) {}

//   saveBill(billData: any): Observable<any> {
//     // We send it as text/plain to avoid Google's strict CORS preflight blocks
//     const headers = new HttpHeaders().set('Content-Type', 'text/plain;charset=utf-8');
//     return this.http.post(this.scriptUrl, JSON.stringify(billData), { headers });
//   }

//   getSalesHistory(): Observable<any[]> {
//     return this.http.get<any[]>(this.scriptUrl);
//   }
// }


import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, BehaviorSubject, tap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class GoogleSheetsService {
  private scriptUrl = 'https://script.google.com/macros/s/AKfycbxiVW5tvhak-RyFh_bvR5VpLGNSGFOrt0Mutk8bHjpIcmxfMSp9XPfk-RoUYCft-YbI/exec';

  // This is our "Memory Cache"
  private cachedSales = new BehaviorSubject<any[]>([]);
  
  // Components can subscribe to this to get instant data
  public sales$ = this.cachedSales.asObservable();

  constructor(private http: HttpClient) {}

  // 1. Fetch from Google and SAVE to memory
  fetchSalesHistory(): Observable<any[]> {
    return this.http.get<any[]>(this.scriptUrl).pipe(
      tap((data) => {
        this.cachedSales.next(data);
      })
    );
  }

  // 2. Add a new bill to memory instantly without waiting for Google!
  saveBill(billData: any): Observable<any> {
    const headers = new HttpHeaders().set('Content-Type', 'text/plain;charset=utf-8');
    
    // OPTIMISTIC UI: Instantly push the new bill to the top of our local memory list
    const currentData = this.cachedSales.getValue();
    this.cachedSales.next([billData, ...currentData]);

    // Send it to Google in the background
    return this.http.post(this.scriptUrl, JSON.stringify(billData), { headers });
  }

  // Send the edited data to Google Sheets
  // updateBill(billData: any): Observable<any> {
  //   const headers = new HttpHeaders().set('Content-Type', 'text/plain;charset=utf-8');
    
  //   // Add the secret flag so Google knows this is an edit, not a new bill
  //   const payload = { ...billData, action: 'update' };
    
  //   // OPTIMISTIC UI: Instantly update the local memory cache so it looks fast!
  //   let currentData = this.cachedSales.getValue();
  //   let updatedData = currentData.map(sale => 
  //     sale.Date === billData.Date ? payload : sale
  //   );
  //   this.cachedSales.next(updatedData);

  //   return this.http.post(this.scriptUrl, JSON.stringify(payload), { headers });
  // }

  updateBill(billData: any): Observable<any> {
    const headers = new HttpHeaders().set('Content-Type', 'text/plain;charset=utf-8');
    const payload = { ...billData, action: 'update' };
    
    // We REMOVED the conflicting local cache update from here!
    // The component handles the UI instantly, so this service just talks to Google.

    return this.http.post(this.scriptUrl, JSON.stringify(payload), { headers });
  }

    getSalesHistory(): Observable<any[]> {
    return this.http.get<any[]>(this.scriptUrl);
  }
}