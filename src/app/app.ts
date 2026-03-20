import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';  //RouterLinkActive, RouterLink

@Component({
  selector: 'app-root',
  standalone: true,
  // Make sure RouterOutlet, RouterLink, and RouterLinkActive are in this array!
  imports: [RouterOutlet], 
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  title = 'sales-app';
}


// import { Component, signal } from '@angular/core';
// import { RouterOutlet } from '@angular/router';

// @Component({
//   selector: 'app-root',
//   imports: [RouterOutlet],
//   templateUrl: './app.html',
//   styleUrl: './app.css'
// })
// export class App {
//   protected readonly title = signal('sales-app');
// }
