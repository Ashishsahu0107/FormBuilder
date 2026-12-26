export interface ThemeColors {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  headingText: string;
  bodyText: string;
  labelText: string;
  placeholderText: string;
  inputBg: string;
  inputBorder: string;
  buttonBg: string;
  buttonText: string;
  error: string;
  success: string;
}

export interface ThemeTypography {
  fontFamily: string;
  headingSize: number;
  bodySize: number;
  labelSize: number;
  inputSize: number;
  fontWeight: "400" | "500" | "600" | "700";
  lineHeight: number;
  letterSpacing: number;
  textAlign: "left" | "center" | "right";
}

export interface ThemeLayout {
  style: "classic" | "card" | "minimal" | "full" | "centered";
  formWidth: "sm" | "md" | "lg" | "full";
  columns: 1 | 2;
  contentAlign: "left" | "center";
  fieldSpacing: "compact" | "normal" | "relaxed";
  sectionSpacing: "compact" | "normal" | "relaxed";
}

export interface ThemeInputs {
  height: "sm" | "md" | "lg";
  width: "full" | "auto";
  borderRadius: number;
  borderWidth: number;
  borderColor: string;
  borderStyle: "solid" | "dashed" | "none";
  paddingX: number;
  paddingY: number;
  focusColor: string;
  hoverBorderColor: string;
}

export interface ThemeButton {
  text: string;
  bgColor: string;
  textColor: string;
  size: "sm" | "md" | "lg";
  borderRadius: number;
  width: "auto" | "full";
  align: "left" | "center" | "right";
  hoverBgColor: string;
  shadow: "none" | "sm" | "md" | "lg";
  borderColor: string;
  borderWidth: number;
}

export interface ThemeBranding {
  bgType: "solid" | "gradient" | "image";
  bgGradient: string;
  bgImage: string;
  bgPosition: "center" | "top" | "cover" | "contain";
  overlayColor: string;
  overlayOpacity: number;
  logoUrl: string;
  headerImageUrl: string;
  companyName: string;
  footerText: string;
  thankYouTitle: string;
  thankYouMessage: string;
}

export interface FormThemeConfig {
  id?: string;
  name?: string;
  colors: ThemeColors;
  typography: ThemeTypography;
  layout: ThemeLayout;
  inputs: ThemeInputs;
  button: ThemeButton;
  branding: ThemeBranding;
  customCss: string;
}
