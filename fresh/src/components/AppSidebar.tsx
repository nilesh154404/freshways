import { LayoutDashboard, Package, Users, ShoppingBag, Calendar, MapPin, FileText, Leaf, Megaphone, LogOut, Rss, Bookmark, ShoppingCart, ShieldCheck, RefreshCw, Ban } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";

const allMenuItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, roles: ["Admin", "Vendor","PathalogyVendor"] },
  { title: "Feed", url: "/feed", icon: Rss, roles: ["Customer"] },
  { title: "Browse Vendors", url: "/browse-vendors", icon: ShoppingBag, roles: ["Customer"] },
  { title: "Saved Posts", url: "/saved-posts", icon: Bookmark, roles: ["Customer"] },
  { title: "My Product List", url: "/my-product-list", icon: ShoppingCart, roles: ["Customer"] },
  { title: "Refund and Cancel", url: "/refund-cancel", icon: RefreshCw, roles: ["Customer"] },
  { title: "Cancel Requests", url: "/admin/cancel-requests", icon: Ban, roles: ["Admin", "Vendor", "PathalogyVendor"] },
  { title: "Categories", url: "/categories", icon: Leaf, roles: ["Admin"] },
  // { title: "Service Offerings", url: "/service-offerings", icon: FileText, roles: ["Admin"] },
  { title: "Products", url: "/products", icon: Package, roles: ["Admin", "Vendor","PathalogyVendor"] },
  { title: "Product Price Log", url: "/product-price-log", icon: FileText, roles: ["Admin", "Vendor", "PathalogyVendor"] },
  { title: "Vendors", url: "/vendors", icon: ShoppingBag, roles: ["Admin"] },
  { title: "Subscriptions", url: "/subscriptions", icon: Calendar, roles: ["Admin", "Vendor","PathalogyVendor"] },
  { title: "Users", url: "/users", icon: Users, roles: ["Admin"] },
  { title: "Communities", url: "/communities", icon: MapPin, roles: ["Admin",] },
  { title: "Reports", url: "/reports", icon: FileText, roles: ["Admin"] },
  { title: "Pathology", url: "/pathology-order-report", icon: FileText, roles: ["PathalogyVendor"] },
  { title: "Order Report", url: "/order-report", icon: FileText, roles: ["Admin", "Vendor"] },
  { title: "Marketing", url: "/marketing", icon: Megaphone, roles: ["Admin", "Vendor","PathalogyVendor"] },
  // { title: "Privacy Policy", url: "/privacy-policy", icon: ShieldCheck, roles: ["Customer"], openInPage: true },
];

export function AppSidebar() {
  const { open } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname;
  const role = localStorage.getItem("role");
  const menuItems = allMenuItems.filter(item =>
    role ? item.roles.includes(role) : false
  );
  const isActive = (path: string) => currentPath === path;
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("role");
    localStorage.removeItem("profileId");
    navigate("/login");
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border py-4">
        <div className="flex flex-col items-center gap-2 px-3">
          {open ? (
            <div className="flex items-center justify-center bg-white rounded-lg px-3 py-1.5 shadow-sm">
              <img src="/images/logo.png" alt="Freshwayz" className="h-9 w-auto object-contain" />
            </div>
          ) : (
            <div className="flex items-center justify-center bg-white rounded-lg p-1.5 shadow-sm">
              <img src="/images/mini_logo.png" alt="Freshwayz" className="h-7 w-7 object-contain" />
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) =>
                item.title === "Privacy Policy" ? (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={privacyOpen} onClick={() => setPrivacyOpen(true)}>
                      <div className="flex items-center gap-3 px-3 py-2 rounded-md transition-colors hover:bg-sidebar-accent cursor-pointer">
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </div>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ) : (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <NavLink
                        to={item.url}
                        end
                        className="flex items-center gap-3 px-3 py-2 rounded-md transition-colors hover:bg-sidebar-accent"
                        activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              )}
            </SidebarMenu>
            {privacyOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40" onClick={() => setPrivacyOpen(false)}>
                <div className="relative w-full max-w-2xl mx-auto" onClick={e => e.stopPropagation()}>
                  <button className="absolute top-2 right-2 text-green-700 hover:text-green-900" onClick={() => setPrivacyOpen(false)}>
                    ×
                  </button>
                  <PrivacyPolicy />
                </div>
              </div>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
        
        {/* Logout Button */}
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton 
                  onClick={handleLogout} 
                  className="bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white hover:text-white shadow-lg hover:shadow-xl transition-all duration-300 border-none font-semibold"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
