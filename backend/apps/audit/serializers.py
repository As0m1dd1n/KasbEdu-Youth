from rest_framework import serializers

from apps.audit.models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    actor_login = serializers.CharField(source="actor.login", default=None, read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor_login", "action", "object_type", "object_id", "changes", "ip", "created_at"]
