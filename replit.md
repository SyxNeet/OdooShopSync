# Odoo-Shopify Sync Application

## Overview

This is a full-stack web application that provides real-time synchronization between Odoo ERP and Shopify e-commerce platforms. The system enables bidirectional data sync for orders, products, inventory, customers, and pricing data with comprehensive monitoring, logging, and manual control capabilities. Built with a modern React frontend and Express.js backend, it features a clean dashboard interface for managing sync operations and monitoring system health.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite for development
- **UI Components**: Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with CSS variables for theming
- **Routing**: Wouter for client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **Real-time Updates**: WebSocket connection for live sync status updates

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Real-time Communication**: WebSocket server for broadcasting sync updates
- **API Design**: RESTful API with structured error handling and logging middleware

### Database Schema Design
- **Sync Configurations**: Entity-specific sync settings with direction, scheduling, and automation preferences
- **Sync Operations**: Detailed operation tracking with status, timing, and error metrics
- **Sync Logs**: Granular logging for individual record synchronization attempts
- **Connection Status**: Real-time monitoring of external service connectivity
- **System Stats**: Aggregated statistics for dashboard metrics
- **User Management**: Basic authentication and user session handling

### External Service Integration
- **Odoo Integration**: Service layer for XML-RPC/JSON-RPC communication with Odoo ERP
- **Shopify Integration**: REST API client for Shopify Admin API operations
- **Sync Service**: Orchestration layer managing bidirectional data flow between platforms

### Development Tooling
- **Build System**: Vite with TypeScript compilation and React Fast Refresh
- **Code Quality**: TypeScript strict mode with comprehensive type definitions
- **Database Migrations**: Drizzle Kit for schema management and migrations
- **Development Environment**: Hot module replacement with error overlay and debugging tools

## External Dependencies

### Database
- **Neon Database**: Serverless PostgreSQL hosting via `@neondatabase/serverless`
- **Connection Pooling**: Built-in connection pool management for scalability

### UI Framework
- **Radix UI**: Comprehensive set of accessible, unstyled UI primitives
- **Lucide React**: Icon library providing consistent iconography
- **Tailwind CSS**: Utility-first CSS framework with custom design system

### Data Management
- **TanStack Query**: Server state synchronization with caching and background updates
- **React Hook Form**: Form state management with validation via Zod schemas
- **Date Handling**: date-fns library for date manipulation and formatting

### Real-time Features
- **WebSocket**: Native WebSocket implementation for real-time sync status updates
- **Server-Sent Events**: Fallback mechanism for real-time communication

### External APIs
- **Odoo ERP**: XML-RPC or JSON-RPC endpoints for ERP data operations
- **Shopify Admin API**: REST API for e-commerce platform integration
- **Webhook Support**: Incoming webhook handling for real-time data updates

### Development Tools
- **Replit Integration**: Development environment plugins for enhanced debugging and cartography
- **TypeScript**: Static type checking with strict configuration
- **ESBuild**: Fast bundling for production builds