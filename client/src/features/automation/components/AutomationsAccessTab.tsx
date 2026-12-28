import toast from "react-hot-toast";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { automationService } from "../api/automation.service";

interface AutomationsAccessTabProps {
  formId: string;
  hasPassword?: boolean;
  password: string;
  onPasswordChange: (v: string) => void;
  allowedDomains: string;
  onAllowedDomainsChange: (v: string) => void;
  unavailableMessage: string;
  onUnavailableMessageChange: (v: string) => void;
  honeypotEnabled: boolean;
  onHoneypotEnabledChange: (v: boolean) => void;
  captchaEnabled: boolean;
  onCaptchaEnabledChange: (v: boolean) => void;
  saveAndContinueEnabled: boolean;
  onSaveAndContinueEnabledChange: (v: boolean) => void;
  expiryDays: number;
  onExpiryDaysChange: (v: number) => void;
  onSaveAccess: () => void;
}

export function AutomationsAccessTab({
  formId,
  hasPassword,
  password,
  onPasswordChange,
  allowedDomains,
  onAllowedDomainsChange,
  unavailableMessage,
  onUnavailableMessageChange,
  honeypotEnabled,
  onHoneypotEnabledChange,
  captchaEnabled,
  onCaptchaEnabledChange,
  saveAndContinueEnabled,
  onSaveAndContinueEnabledChange,
  expiryDays,
  onExpiryDaysChange,
  onSaveAccess,
}: AutomationsAccessTabProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs">
          Form Password Protection (leave blank to keep unchanged)
        </Label>
        <div className="flex gap-2">
          <Input
            type="password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="Set new form password..."
            className="h-8 text-xs flex-1"
          />
          {hasPassword && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                await automationService.updateAccessSettings(formId, {
                  clearPassword: true,
                });
                toast.success("Password removed");
              }}
              className="h-8 text-xs text-red-600"
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">
          Allowed Embed/Origin Domains (comma-separated)
        </Label>
        <Input
          value={allowedDomains}
          onChange={(e) => onAllowedDomainsChange(e.target.value)}
          placeholder="school.edu, portal.company.com"
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Custom Unavailable / Closed Message</Label>
        <Input
          value={unavailableMessage}
          onChange={(e) => onUnavailableMessageChange(e.target.value)}
          placeholder="Applications are currently closed."
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-2.5 pt-2 border-t border-gray-100 text-xs">
        <label className="flex items-center justify-between cursor-pointer">
          <span>Honeypot Anti-Spam Protection</span>
          <input
            type="checkbox"
            checked={honeypotEnabled}
            onChange={(e) => onHoneypotEnabledChange(e.target.checked)}
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span>Enable CAPTCHA Verification</span>
          <input
            type="checkbox"
            checked={captchaEnabled}
            onChange={(e) => onCaptchaEnabledChange(e.target.checked)}
          />
        </label>
        <label className="flex items-center justify-between cursor-pointer">
          <span>Enable Save &amp; Continue Later (Draft Resume Links)</span>
          <input
            type="checkbox"
            checked={saveAndContinueEnabled}
            onChange={(e) => onSaveAndContinueEnabledChange(e.target.checked)}
          />
        </label>
        {saveAndContinueEnabled && (
          <div className="flex items-center justify-between pl-4">
            <span className="text-gray-500">Draft Expiration (Days)</span>
            <Input
              type="number"
              min={1}
              max={30}
              value={expiryDays}
              onChange={(e) =>
                onExpiryDaysChange(Number(e.target.value) || 7)
              }
              className="w-20 h-7 text-xs"
            />
          </div>
        )}
      </div>

      <Button type="button" onClick={onSaveAccess} className="w-full">
        Save Access &amp; Security Settings
      </Button>
    </div>
  );
}
